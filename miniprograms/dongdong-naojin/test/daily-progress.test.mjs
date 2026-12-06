import assert from "node:assert/strict";
import { test } from "node:test";
import {
    DailyProgressManager,
    DAILY_PROGRESS_STORAGE_KEY,
    formatLocalDate,
} from "../assets/scripts/game/daily-progress.ts";
import { StorageManager } from "../assets/scripts/core/storage-manager.ts";
import { GAME_IDS } from "../assets/scripts/data/game-config.ts";

function makeBackend() {
    const map = new Map();
    return {
        get: (key) => map.get(key),
        set: (key, value) => {
            map.set(key, value);
        },
        remove: (key) => {
            map.delete(key);
        },
        _map: map,
    };
}

const DAY1 = () => new Date(2026, 0, 1);
const DAY2 = () => new Date(2026, 0, 2);

test("首次游玩（空存储）首局从最简单层级难度 1 开始", () => {
    const dp = new DailyProgressManager(new StorageManager(makeBackend()), {
        clock: DAY1,
        random: () => 0.5,
    });
    const challenge = dp.nextChallenge();
    assert.equal(challenge.difficulty, 1);
    assert.ok(GAME_IDS.includes(challenge.gameId));
});

test("formatLocalDate 输出本地时区 YYYY-MM-DD", () => {
    assert.equal(formatLocalDate(new Date(2026, 0, 1)), "2026-01-01");
    assert.equal(formatLocalDate(new Date(2026, 11, 31)), "2026-12-31");
});

test("一个周期内 11 局覆盖全部玩法且不重复，难度恒为当前周期等级", () => {
    const dp = new DailyProgressManager(new StorageManager(makeBackend()), {
        clock: DAY1,
        random: () => 0,
    });
    dp.resetToday();
    const seen = [];
    for (let i = 0; i < GAME_IDS.length; i += 1) {
        const challenge = dp.nextChallenge();
        assert.equal(challenge.difficulty, 1);
        seen.push(challenge.gameId);
        dp.markCleared(challenge.gameId);
    }
    assert.deepEqual(seen, GAME_IDS);
});

test("未通关（失败）不推进进度，下一局仍可能重复同一玩法", () => {
    const dp = new DailyProgressManager(new StorageManager(makeBackend()), {
        clock: DAY1,
        random: () => 0,
    });
    dp.resetToday();
    const first = dp.nextChallenge();
    const second = dp.nextChallenge();
    assert.equal(second.gameId, first.gameId);
    assert.equal(second.difficulty, 1);
    assert.deepEqual(dp.getSnapshot().cleared, []);
});

test("通关全部 11 种后整体难度提升一级并开启新一轮", () => {
    const dp = new DailyProgressManager(new StorageManager(makeBackend()), {
        clock: DAY1,
        random: () => 0,
    });
    dp.resetToday();
    for (const gameId of GAME_IDS) {
        dp.markCleared(gameId);
    }
    const next = dp.nextChallenge();
    assert.equal(next.difficulty, 2);
    assert.equal(next.gameId, "G01");
    assert.deepEqual(dp.getSnapshot().cleared, []);
});

test("难度逐级递进到上限 5，到达上限后不再提升", () => {
    const dp = new DailyProgressManager(new StorageManager(makeBackend()), {
        clock: DAY1,
        random: () => 0,
    });
    dp.resetToday();
    // 完成 4 轮：1 → 2 → 3 → 4 → 5
    for (let round = 1; round <= 4; round += 1) {
        for (const gameId of GAME_IDS) {
            dp.markCleared(gameId);
        }
        const challenge = dp.nextChallenge();
        assert.equal(challenge.difficulty, round + 1);
    }
    // 第 5 轮通关后仍停留在 5
    for (const gameId of GAME_IDS) {
        dp.markCleared(gameId);
    }
    assert.equal(dp.nextChallenge().difficulty, 5);
    assert.equal(dp.getSnapshot().cycleLevel, 5);
});

test("markCleared 幂等：重复通关同一种不重复计入", () => {
    const dp = new DailyProgressManager(new StorageManager(makeBackend()), {
        clock: DAY1,
    });
    dp.resetToday();
    dp.markCleared("G01");
    dp.markCleared("G01");
    dp.markCleared("G01");
    assert.deepEqual(dp.getSnapshot().cleared, ["G01"]);
});

test("每日首次进入完全重置：难度回到 1 且清空已通关集合", () => {
    const backend = makeBackend();
    const storage = new StorageManager(backend);
    const day1 = new DailyProgressManager(storage, { clock: DAY1 });
    // 第一天：通关两轮 + 第三轮通关 2 个
    for (let round = 0; round < 2; round += 1) {
        for (const gameId of GAME_IDS) {
            day1.markCleared(gameId);
        }
        day1.nextChallenge();
    }
    day1.markCleared("G01");
    day1.markCleared("G02");
    const before = day1.getSnapshot();
    assert.equal(before.cycleLevel, 3);
    assert.deepEqual(before.cleared, ["G01", "G02"]);

    // 第二天：新实例读取同一存储
    const day2 = new DailyProgressManager(storage, { clock: DAY2 });
    const after = day2.getSnapshot();
    assert.equal(after.cycleLevel, 1);
    assert.deepEqual(after.cleared, []);
    assert.equal(after.date, "2026-01-02");
});

test("同一自然日内多个实例共享进度状态", () => {
    const storage = new StorageManager(makeBackend());
    const producer = new DailyProgressManager(storage, { clock: DAY1 });
    producer.markCleared("G05");
    producer.markCleared("G09");

    const consumer = new DailyProgressManager(storage, { clock: DAY1 });
    const snapshot = consumer.getSnapshot();
    assert.deepEqual(snapshot.cleared, ["G05", "G09"]);

    // consumer 选下一局时不会再选已通关的 G05/G09
    const alwaysFirst = new DailyProgressManager(storage, {
        clock: DAY1,
        random: () => 0,
    });
    assert.equal(alwaysFirst.nextChallenge().gameId, "G01");
});

test("损坏状态自动规范化：cycleLevel clamp 到 1~5，cleared 过滤非法并去重", () => {
    const backend = makeBackend();
    backend.set(DAILY_PROGRESS_STORAGE_KEY, {
        date: "2026-01-01",
        cycleLevel: 99,
        cleared: ["G01", "G99", "G02", "G01", null, 5, undefined, "G11"],
    });
    const dp = new DailyProgressManager(new StorageManager(backend), {
        clock: DAY1,
    });
    const snapshot = dp.getSnapshot();
    assert.equal(snapshot.cycleLevel, 5);
    assert.deepEqual(snapshot.cleared, ["G01", "G02", "G11"]);
});

test("date 缺失或非法时视为需要重置", () => {
    const backend = makeBackend();
    backend.set(DAILY_PROGRESS_STORAGE_KEY, {
        cycleLevel: 4,
        cleared: ["G03"],
    });
    const dp = new DailyProgressManager(new StorageManager(backend), {
        clock: DAY1,
    });
    const snapshot = dp.getSnapshot();
    assert.equal(snapshot.cycleLevel, 1);
    assert.deepEqual(snapshot.cleared, []);
    assert.equal(snapshot.date, "2026-01-01");
});

test("非对象存储值不会导致崩溃，按空状态重置", () => {
    const backend = makeBackend();
    backend.set(DAILY_PROGRESS_STORAGE_KEY, "not-an-object");
    const dp = new DailyProgressManager(new StorageManager(backend), {
        clock: DAY1,
        random: () => 0,
    });
    assert.equal(dp.nextChallenge().difficulty, 1);
    assert.deepEqual(dp.getSnapshot().cleared, []);
});

test("cycleLevel 低于下限时钳制为 1", () => {
    const backend = makeBackend();
    backend.set(DAILY_PROGRESS_STORAGE_KEY, {
        date: "2026-01-01",
        cycleLevel: -3,
        cleared: [],
    });
    const dp = new DailyProgressManager(new StorageManager(backend), {
        clock: DAY1,
    });
    assert.equal(dp.getSnapshot().cycleLevel, 1);
});

test("resetToday 强制回到当日初始状态", () => {
    const dp = new DailyProgressManager(new StorageManager(makeBackend()), {
        clock: DAY1,
    });
    for (const gameId of GAME_IDS) {
        dp.markCleared(gameId);
    }
    dp.nextChallenge(); // 升到 2
    assert.equal(dp.getSnapshot().cycleLevel, 2);
    dp.resetToday();
    const snapshot = dp.getSnapshot();
    assert.equal(snapshot.cycleLevel, 1);
    assert.deepEqual(snapshot.cleared, []);
    assert.equal(snapshot.date, "2026-01-01");
});
