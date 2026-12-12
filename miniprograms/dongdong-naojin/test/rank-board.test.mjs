import assert from "node:assert/strict";
import { test } from "node:test";
import { StorageManager } from "../assets/scripts/core/storage-manager.ts";
import { getBeijingWeekKey } from "../assets/scripts/game/rank-score.ts";
import { RankSync } from "../assets/scripts/game/rank-sync.ts";
import {
    buildRankRows,
    buildSelfRow,
    formatScore,
    loadRankView,
    shortenName,
} from "../assets/scripts/ui/rank-board.ts";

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
        rankText: "1",
        name: "王秀兰",
        scoreText: "1280 分",
        avatarText: "王",
        isSelf: false,
    });
    assert.equal(rows[1].rank, 2);
    assert.equal(rows[1].rankText, "2");
    assert.equal(rows[1].avatarText, "李");
});

test("self row marks the local player", () => {
    const row = buildSelfRow(760, 6);
    assert.equal(row.rank, 6);
    assert.equal(row.rankText, "6");
    assert.equal(row.name, "我");
    assert.equal(row.avatarText, "我");
    assert.equal(row.scoreText, "760 分");
    assert.equal(row.isSelf, true);
});

test("self row shows a dash when the friend rank is unknown", () => {
    const row = buildSelfRow(760, null);
    assert.equal(row.rank, 0);
    assert.equal(row.rankText, "—");
});

test("rank view degrades to local score without platform data", () => {
    const view = loadRankView("week", new RankSync(createStorage(), null));
    assert.equal(view.available, false);
    assert.deepEqual(view.rows, []);
    assert.equal(view.selfRow.scoreText, "0 分");
});

test("self row reads weekly and lifetime scores separately", async () => {
    const storage = createStorage();
    const rank = new RankSync(storage, null);
    await rank.recordLevelWin(120, Date.parse("2026-12-09T04:00:00Z"));
    assert.equal(loadRankView("week", rank).selfRow.scoreText, "120 分");
    assert.equal(loadRankView("history", rank).selfRow.scoreText, "120 分");
});
