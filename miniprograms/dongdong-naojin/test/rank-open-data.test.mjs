import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createContext, runInContext } from "node:vm";

const NOW = Date.parse("2026-12-09T04:00:00Z");
const source = readFileSync(
    new URL("../open-data/index.js", import.meta.url),
    "utf8",
);

function setup(weeklyScore, updatedAt = NOW) {
    const state = {
        now: NOW,
        kv: JSON.stringify({
            wxgame: { score: weeklyScore, update_time: updatedAt / 1000 },
        }),
        reads: 0,
        writes: 0,
    };
    let receive;
    const wx = {
        onMessage(callback) {
            receive = callback;
        },
        getUserCloudStorage({ keyList, success, fail }) {
            state.reads++;
            assert.deepEqual([...keyList], ["mgrank"]);
            if (state.failRead) fail();
            else success({ KVDataList: [{ key: "mgrank", value: state.kv }] });
        },
        setUserCloudStorage({ KVDataList, success, fail }) {
            state.writes++;
            assert.equal(KVDataList[0].key, "mgrank");
            const commit = () => {
                state.kv = KVDataList[0].value;
                if (state.loseResponse) fail();
                else success();
            };
            if (state.delayWrite) state.commit = commit;
            else commit();
        },
    };
    const context = createContext({ wx });
    context.Date = class extends Date {
        static now() {
            return state.now;
        }
    };
    runInContext(source, context);
    return {
        state,
        send(contribution, options = {}) {
            receive({
                action: "sync-week",
                weekKey: "2026-12-07",
                sourceId: "source-this-device",
                previousScore: 0,
                contribution,
                ...options,
            });
        },
        settle: () => runInContext("weeklyQueue", context),
        score: () => JSON.parse(state.kv).wxgame.score,
    };
}

test("weekly merge adds unsynced wins to a higher remote score", async () => {
    const rank = setup(500);
    rank.send(20, { previousScore: 100 });
    await rank.settle();
    assert.equal(rank.score(), 520);
    rank.send(35, { previousScore: 100 });
    await rank.settle();
    assert.equal(rank.score(), 535);
});

test("weekly writes wait for the preceding write before reading a new baseline", async () => {
    const rank = setup(500);
    rank.state.delayWrite = true;
    rank.send(20);
    rank.send(35);
    await new Promise(setImmediate);
    assert.equal(rank.state.reads, 1);
    assert.equal(rank.state.writes, 1);
    rank.state.delayWrite = false;
    rank.state.commit();
    await rank.settle();
    assert.equal(rank.state.writes, 2);
    assert.equal(rank.score(), 535);
});

test("weekly retries read errors and lost write responses without double counting", async () => {
    const rank = setup(500);
    rank.state.failRead = true;
    rank.send(20);
    await rank.settle();
    assert.equal(rank.state.writes, 0);
    rank.state.failRead = false;
    rank.state.loseResponse = true;
    rank.send(20);
    await rank.settle();
    rank.state.loseResponse = false;
    rank.send(20);
    rank.send(35);
    await rank.settle();
    assert.equal(rank.state.writes, 2);
    assert.equal(rank.score(), 535);
});

test("weekly sync ignores a queued old week and excludes old remote scores", async () => {
    const rank = setup(500, NOW - 7 * 86400000);
    rank.send(15, { weekKey: "2026-11-30" });
    rank.send(20);
    await rank.settle();
    assert.equal(rank.state.writes, 1);
    assert.equal(rank.score(), 20);
});
