import assert from "node:assert/strict";
import { test } from "node:test";
import { StorageManager } from "../assets/scripts/core/storage-manager.ts";
import {
    formatRankKv,
    getBeijingWeekKey,
    normalizeWeekly,
    parseRankKv,
    weeklyScoreFromKv,
} from "../assets/scripts/game/rank-score.ts";
import {
    PENDING_SCORE_KEY,
    RankSync,
    TOTAL_SCORE_KEY,
    WEEK_STATE_KEY,
} from "../assets/scripts/game/rank-sync.ts";

const NOW = Date.parse("2026-12-09T04:00:00Z");
const LAST_WEEK = Date.parse("2026-12-01T04:00:00Z");

function createStorage(seed) {
    const map = new Map(seed === undefined ? [] : Object.entries(seed));
    return new StorageManager({
        get: (key) => map.get(key),
        set: (key, value) => map.set(key, value),
        remove: (key) => map.delete(key),
    });
}

function createPlatform(options = {}) {
    const state = {
        weekly: options.weekly,
        history: undefined,
        uploads: [],
        total: options.cloudTotal ?? 0,
        failWrite: options.failWrite ?? false,
        failUpload: options.failUpload ?? false,
    };
    return {
        state,
        readWeeklyValue: async () => state.weekly,
        writeWeeklyValue: async (value) => {
            if (state.failWrite) throw new Error("write failed");
            state.weekly = value;
        },
        uploadHistory: async (delta) => {
            if (state.failUpload) throw new Error("upload failed");
            state.uploads.push(delta);
            state.total += delta;
            return state.total;
        },
        writeHistoryValue: async (value) => {
            state.history = value;
        },
    };
}

test("week key rolls over at Beijing Monday midnight", () => {
    assert.equal(
        getBeijingWeekKey(Date.parse("2026-12-06T15:59:59Z")),
        "2026-11-30",
    );
    assert.equal(
        getBeijingWeekKey(Date.parse("2026-12-06T16:00:00Z")),
        "2026-12-07",
    );
});

test("rank kv round-trips and rejects invalid payloads", () => {
    const value = formatRankKv(1280.9, NOW);
    assert.deepEqual(parseRankKv(value), {
        score: 1280,
        updatedAtMs: Math.floor(NOW / 1000) * 1000,
    });
    assert.equal(parseRankKv("not json"), null);
    assert.equal(parseRankKv(JSON.stringify({ wxgame: { score: -1 } })), null);
});

test("weekly kv from a previous week counts as zero", () => {
    assert.equal(weeklyScoreFromKv(formatRankKv(500, LAST_WEEK), NOW), 0);
    assert.equal(weeklyScoreFromKv(formatRankKv(500, NOW), NOW), 500);
});

test("local weekly state resets when the week changes", () => {
    assert.deepEqual(
        normalizeWeekly({ weekKey: "2026-11-30", score: 500 }, NOW),
        { weekKey: "2026-12-07", score: 0 },
    );
});

test("a level win accumulates weekly, lifetime and pending scores", async () => {
    const platform = createPlatform();
    const rank = new RankSync(createStorage(), platform);
    await rank.recordLevelWin(120, NOW);

    assert.equal(rank.getWeeklyScore(NOW), 120);
    assert.equal(rank.getTotalScore(), 120);
    assert.equal(rank.getPendingScore(), 120);
    assert.equal(parseRankKv(platform.state.weekly)?.score, 120);
});

test("consecutive wins add up within the same week", async () => {
    const platform = createPlatform();
    const rank = new RankSync(createStorage(), platform);
    await rank.recordLevelWin(100, NOW);
    await rank.recordLevelWin(50, NOW);

    assert.equal(rank.getWeeklyScore(NOW), 150);
    assert.equal(parseRankKv(platform.state.weekly)?.score, 150);
});

test("a new week resets the weekly board but keeps lifetime totals", async () => {
    const storage = createStorage({
        [WEEK_STATE_KEY]: { weekKey: "2026-11-30", score: 500 },
        [TOTAL_SCORE_KEY]: 500,
        [PENDING_SCORE_KEY]: 500,
    });
    const platform = createPlatform({ weekly: formatRankKv(500, LAST_WEEK) });
    const rank = new RankSync(storage, platform);
    await rank.recordLevelWin(30, NOW);

    assert.equal(rank.getWeeklyScore(NOW), 30);
    assert.equal(parseRankKv(platform.state.weekly)?.score, 30);
    assert.equal(rank.getTotalScore(), 530);
    assert.equal(rank.getPendingScore(), 530);
});

test("flush uploads pending score once and clears the uploaded part", async () => {
    const platform = createPlatform({ cloudTotal: 1000 });
    const rank = new RankSync(createStorage(), platform);
    await rank.recordLevelWin(100, NOW);
    await rank.recordLevelWin(50, NOW);

    await rank.flushHistory(NOW);

    assert.deepEqual(platform.state.uploads, [150]);
    assert.equal(rank.getPendingScore(), 0);
    assert.equal(rank.getTotalScore(), 1150);
    assert.equal(parseRankKv(platform.state.history)?.score, 1150);
});

test("a failed upload keeps the pending queue for the next reopen", async () => {
    const platform = createPlatform({ failUpload: true });
    const rank = new RankSync(createStorage(), platform);
    await rank.recordLevelWin(80, NOW);

    await rank.flushHistory(NOW);

    assert.equal(rank.getPendingScore(), 80);
    assert.equal(rank.getTotalScore(), 80);
    assert.equal(platform.state.history, undefined);
});

test("overlapping flushes do not submit the same pending score twice", async () => {
    const platform = createPlatform();
    const rank = new RankSync(createStorage(), platform);
    await rank.recordLevelWin(60, NOW);

    await Promise.all([rank.flushHistory(NOW), rank.flushHistory(NOW)]);

    assert.deepEqual(platform.state.uploads, [60]);
    assert.equal(rank.getPendingScore(), 0);
});

test("non-positive scores are ignored", async () => {
    const platform = createPlatform();
    const rank = new RankSync(createStorage(), platform);
    await rank.recordLevelWin(0, NOW);
    await rank.recordLevelWin(-20, NOW);

    assert.equal(rank.getWeeklyScore(NOW), 0);
    assert.equal(rank.getTotalScore(), 0);
    assert.equal(rank.getPendingScore(), 0);
    assert.equal(platform.state.weekly, undefined);
});

test("scores added during an upload stay in the pending queue", async () => {
    let release;
    const gate = new Promise((resolve) => {
        release = resolve;
    });
    const storage = createStorage();
    const platform = {
        state: { uploads: [] },
        readWeeklyValue: async () => undefined,
        writeWeeklyValue: async () => {},
        uploadHistory: async (delta) => {
            platform.state.uploads.push(delta);
            await gate;
            return 1000 + delta;
        },
        writeHistoryValue: async () => {},
    };
    const rank = new RankSync(storage, platform);
    await rank.recordLevelWin(40, NOW);

    const flushing = rank.flushHistory(NOW);
    await rank.recordLevelWin(25, NOW);
    release();
    await flushing;

    assert.deepEqual(platform.state.uploads, [40]);
    assert.equal(rank.getPendingScore(), 25);
    assert.equal(rank.getTotalScore(), 1065);
});

test("reopening retries a committed batch with its original ID", async () => {
    const storage = createStorage();
    const platform = createPlatform();
    const receipts = new Map();
    platform.uploadHistory = async (delta, id) => {
        if (!receipts.has(id)) {
            receipts.set(id, delta);
            throw new Error("response lost after commit");
        }
        assert.equal(receipts.get(id), delta);
        return delta;
    };

    const rank = new RankSync(storage, platform);
    await rank.recordLevelWin(40, NOW);
    await rank.flushHistory(NOW);
    await rank.recordLevelWin(25, NOW);
    const reopened = new RankSync(storage, platform);
    await reopened.flushHistory(NOW);

    assert.equal(receipts.size, 1);
    assert.equal(reopened.getPendingScore(), 25);
    assert.equal(reopened.getTotalScore(), 65);
    assert.equal(parseRankKv(platform.state.history)?.score, 40);
});

test("reopening retries failed history KV publication without re-uploading", async () => {
    const storage = createStorage();
    const platform = createPlatform();
    const publish = platform.writeHistoryValue;
    platform.writeHistoryValue = async () => {
        throw new Error("KV unavailable");
    };
    const rank = new RankSync(storage, platform);
    await rank.recordLevelWin(40, NOW);
    await rank.flushHistory(NOW);
    assert.equal(rank.getPendingScore(), 0);
    assert.equal(platform.state.history, undefined);

    platform.writeHistoryValue = publish;
    await new RankSync(storage, platform).flushHistory(NOW);
    assert.deepEqual(platform.state.uploads, [40]);
    assert.equal(parseRankKv(platform.state.history)?.score, 40);
});
