import assert from "node:assert/strict";
import { test } from "node:test";
import { GameManager } from "../assets/scripts/core/game-manager.ts";
import { StorageManager } from "../assets/scripts/core/storage-manager.ts";
import {
    buildRankRows,
    buildSelfRow,
    formatScore,
    getBeijingWeekKey,
    loadRankView,
    shortenName,
} from "../assets/scripts/ui/rank-board.ts";

const SESSION_SCORE_KEY = "dongdong-naojin/session-score";

function createStorage(seed) {
    const map = new Map(seed === undefined ? [] : Object.entries(seed));
    return new StorageManager({
        get: (key) => map.get(key),
        set: (key, value) => map.set(key, value),
        remove: (key) => map.delete(key),
    });
}

test("week key resets at Beijing Monday midnight", () => {
    assert.equal(
        getBeijingWeekKey(Date.parse("2026-12-06T15:59:59Z")),
        "2026-11-30",
    );
    assert.equal(
        getBeijingWeekKey(Date.parse("2026-12-06T16:00:00Z")),
        "2026-12-07",
    );
    assert.equal(
        getBeijingWeekKey(Date.parse("2026-12-09T04:00:00Z")),
        "2026-12-07",
    );
});

test("scores are formatted with unit and never negative", () => {
    assert.equal(formatScore(1280), "1280 分");
    assert.equal(formatScore(0), "0 分");
    assert.equal(formatScore(-30), "0 分");
    assert.equal(formatScore(42.5), "43 分");
});

test("long names are truncated with an ellipsis", () => {
    assert.equal(shortenName("王秀兰", 7), "王秀兰");
    assert.equal(shortenName("一二三四五六七八九十甲乙", 7), "一二三四五六七…");
    assert.equal(shortenName("王秀兰", 0), "…");
});

test("rank rows are numbered from one and keep avatar initial", () => {
    const rows = buildRankRows([
        { name: "王秀兰", score: 1280 },
        { name: "李建国", score: 1150 },
    ]);
    assert.equal(rows.length, 2);
    assert.deepEqual(rows[0], {
        rank: 1,
        name: "王秀兰",
        scoreText: "1280 分",
        avatarText: "王",
        isSelf: false,
    });
    assert.equal(rows[1].rank, 2);
    assert.equal(rows[1].avatarText, "李");
});

test("self row marks the local player", () => {
    const row = buildSelfRow(760, 6);
    assert.equal(row.rank, 6);
    assert.equal(row.name, "我");
    assert.equal(row.avatarText, "我");
    assert.equal(row.scoreText, "760 分");
    assert.equal(row.isSelf, true);
});

test("rank view degrades to local score without platform data", () => {
    const storage = createStorage({ [SESSION_SCORE_KEY]: 760 });
    const view = loadRankView(new GameManager(storage));
    assert.equal(view.available, false);
    assert.deepEqual(view.rows, []);
    assert.equal(view.selfRow.scoreText, "760 分");
});
