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
        selfWrites: 0,
        selfRankValue: null,
        friendReads: 0,
        inFlightReads: 0,
        maxInFlightReads: 0,
        friendKeyLists: [],
        friendQueue: [],
        heldFriendReads: false,
        failFriendReads: 0,
        friendFailError: null,
        selfInfo: undefined,
        selfInfoCalls: 0,
        texts: [],
        canvas: { width: 636, height: 540 },
        canvasThrows: false,
    };
    const timers = [];
    const canvasContext = {
        clearRect() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        arc() {},
        arcTo() {},
        rect() {},
        fill() {},
        stroke() {},
        save() {},
        restore() {},
        clip() {},
        drawImage() {},
        setLineDash() {},
        fillText(text) {
            state.texts.push(String(text));
        },
    };
    let receive;
    const wx = {
        onMessage(callback) {
            receive = callback;
        },
        getSharedCanvas() {
            if (state.canvasThrows) throw new Error("canvas unavailable");
            return {
                width: state.canvas.width,
                height: state.canvas.height,
                getContext: () => canvasContext,
            };
        },
        getFriendCloudStorage({ keyList, success, fail }) {
            state.friendReads++;
            state.friendKeyLists.push([...keyList]);
            state.inFlightReads++;
            state.maxInFlightReads = Math.max(
                state.maxInFlightReads,
                state.inFlightReads,
            );
            const settle = (callback, value) => {
                state.inFlightReads--;
                callback(value);
            };
            if (state.heldFriendReads) {
                state.friendQueue.push({
                    success: () => settle(success, { data: state.friendData }),
                    fail: () => settle(fail),
                });
            } else if (state.failFriendReads > 0) {
                state.failFriendReads--;
                settle(fail, state.friendFailError ?? undefined);
            } else {
                settle(success, { data: state.friendData });
            }
        },
        getUserCloudStorage({ keyList, success, fail }) {
            state.reads++;
            assert.deepEqual([...keyList], ["mgrank"]);
            if (state.failRead) fail();
            else success({ KVDataList: [{ key: "mgrank", value: state.kv }] });
        },
        getUserInfo({ success, fail }) {
            state.selfInfoCalls++;
            if (state.selfInfo === undefined) {
                fail?.();
                return;
            }
            success({ data: [state.selfInfo] });
        },
        setUserCloudStorage({ KVDataList, success, fail }) {
            if (KVDataList[0].key === "mgrank_self") {
                state.selfWrites++;
                state.selfRankValue = KVDataList[0].value;
                if (success) success();
                return;
            }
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
    const context = createContext({
        wx,
        setTimeout(callback) {
            timers.push(callback);
            return timers.length;
        },
    });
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
        show(action) {
            receive({ action });
        },
        settle: () => runInContext("weeklyQueue", context),
        status: () => runInContext("status", context),
        flushTimers() {
            timers.splice(0, timers.length).forEach((callback) => callback());
        },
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

test("reopening the weekly rank waits for the pending score write", async () => {
    const rank = setup(500);
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 1);

    rank.state.delayWrite = true;
    rank.send(20);
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 1);

    rank.state.delayWrite = false;
    rank.state.commit();
    await rank.settle();
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 2);
});

test("reopening the rank queues a friend read instead of overlapping it", async () => {
    const rank = setup(500);
    rank.state.heldFriendReads = true;
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 1);

    rank.show("show-history");
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 1);

    rank.state.friendQueue.shift().success();
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 2);
    assert.deepEqual(rank.state.friendKeyLists[1], ["mgrank_total"]);

    rank.state.friendQueue.shift().success();
    await new Promise(setImmediate);
    assert.equal(rank.state.maxInFlightReads, 1);
    assert.equal(rank.status(), "ready");
});

test("a transient friend read failure retries before reporting failure", async () => {
    const rank = setup(500);
    rank.state.failFriendReads = 1;
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 1);
    assert.equal(rank.status(), "loading");

    rank.flushTimers();
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 2);
    assert.equal(rank.status(), "ready");
});

test("persistent friend read failures report failure after every retry", async () => {
    const rank = setup(500);
    rank.state.failFriendReads = 3;
    rank.show("show-week");
    await new Promise(setImmediate);
    rank.flushTimers();
    await new Promise(setImmediate);
    rank.flushTimers();
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 3);
    assert.equal(rank.status(), "failed");
});

test("a privacy rejection asks for authorization instead of retrying", async () => {
    const rank = setup(500);
    rank.state.failFriendReads = 3;
    rank.state.friendFailError = {
        errno: 104,
        errMsg: "getFriendCloudStorage:fail privacy permission is not authorized",
    };
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 1);
    assert.equal(rank.status(), "failed");
    assert.ok(rank.state.texts.includes("需要同意隐私授权后查看好友榜"));

    rank.state.failFriendReads = 0;
    rank.state.friendFailError = null;
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.status(), "ready");
});

test("a stuck weekly score write does not block the leaderboard", async () => {
    const rank = setup(500);
    rank.state.delayWrite = true;
    rank.send(20);
    await new Promise(setImmediate);
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 0);

    rank.flushTimers();
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 1);
});

test("finishing a weekly score write does not trigger another friend read", async () => {
    const rank = setup(500);
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 1);

    rank.send(20);
    await rank.settle();
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 1);
});

test("a shared canvas without size yet redraws once it is ready", async () => {
    const rank = setup(500);
    rank.state.canvas = { width: 0, height: 0 };
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.deepEqual(rank.state.texts, []);

    rank.state.canvas = { width: 636, height: 540 };
    rank.flushTimers();
    await new Promise(setImmediate);
    assert.equal(rank.status(), "ready");
    assert.ok(rank.state.texts.includes("本周暂无上榜好友"));
});

test("a failing shared canvas does not leave the board blank", async () => {
    const rank = setup(500);
    rank.state.canvasThrows = true;
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.deepEqual(rank.state.texts, []);

    rank.state.canvasThrows = false;
    rank.flushTimers();
    await new Promise(setImmediate);
    assert.ok(rank.state.texts.includes("本周暂无上榜好友"));
});

test("malformed friend records fall back to the empty state", async () => {
    const rank = setup(500);
    rank.state.friendData = [null, { nickname: null, KVDataList: null }];
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.status(), "ready");
    assert.ok(rank.state.texts.includes("本周暂无上榜好友"));
    assert.equal(rank.state.maxInFlightReads, 1);
});

function friendEntry(name, score, extra = {}) {
    return {
        nickname: name,
        KVDataList: [
            {
                key: "mgrank",
                value: JSON.stringify({
                    wxgame: { score, update_time: NOW / 1000 },
                }),
            },
        ],
        ...extra,
    };
}

test("the board publishes the self rank for the fixed bar", async () => {
    const rank = setup(200);
    rank.state.friendData = [
        friendEntry("小美", 300),
        friendEntry("我", 200, { isSelfUser: true }),
    ];
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.state.selfWrites, 1);
    assert.deepEqual(JSON.parse(rank.state.selfRankValue), {
        mode: "week",
        rank: 2,
        week: "2026-12-07",
    });
});

test("publishing the self rank is skipped for the settlement preview", async () => {
    const rank = setup(200);
    rank.state.friendData = [friendEntry("小美", 300)];
    rank.show("show-preview");
    await new Promise(setImmediate);
    assert.equal(rank.state.selfWrites, 0);
});

test("the same self rank is not rewritten on every refresh", async () => {
    const rank = setup(200);
    rank.state.friendData = [
        friendEntry("小美", 300),
        friendEntry("我", 200, { isSelfUser: true }),
    ];
    rank.show("show-week");
    await new Promise(setImmediate);
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.state.selfWrites, 1);
});

test("the player is found by openId when isSelfUser is missing", async () => {
    const rank = setup(200);
    rank.state.friendData = [
        friendEntry("小美", 300, { openid: "friend-open-id" }),
        friendEntry("我", 200, { openid: "self-open-id" }),
    ];
    rank.state.selfInfo = { openId: "self-open-id" };
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.state.selfInfoCalls, 1);
    assert.equal(rank.state.selfWrites, 1);
    assert.equal(JSON.parse(rank.state.selfRankValue).rank, 2);
});

test("the player falls back to a unique avatar and nickname match", async () => {
    const rank = setup(200);
    rank.state.friendData = [
        friendEntry("小美", 300, { avatarUrl: "avatar-a" }),
        friendEntry("我", 200, { avatarUrl: "avatar-self" }),
    ];
    rank.state.selfInfo = { avatarUrl: "avatar-self", nickName: "我" };
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(JSON.parse(rank.state.selfRankValue).rank, 2);
});

test("an unidentified player keeps the previously published rank", async () => {
    const rank = setup(200);
    rank.state.friendData = [
        friendEntry("小美", 300, { openid: "friend-open-id" }),
    ];
    rank.state.selfInfo = { openId: "self-open-id" };
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.status(), "ready");
    assert.equal(rank.state.selfWrites, 0);
});
