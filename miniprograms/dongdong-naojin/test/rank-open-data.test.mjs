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
        totalKv: JSON.stringify({ wxgame: { score: 0 } }),
        reads: 0,
        readKeyLists: [],
        writes: 0,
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
        canvas: { width: 636, height: 680 },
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
            state.readKeyLists.push([...keyList]);
            const key = keyList[0];
            assert.ok(key === "mgrank" || key === "mgrank_total");
            if (state.failRead) fail();
            else {
                success({
                    KVDataList: [
                        {
                            key,
                            value: key === "mgrank" ? state.kv : state.totalKv,
                        },
                    ],
                });
            }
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
        show(action, extra = {}) {
            receive({ action, ...extra });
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
    assert.ok(
        rank.state.texts.includes("需要同意隐私授权后查看好友榜（错误码 104）"),
    );

    rank.state.failFriendReads = 0;
    rank.state.friendFailError = null;
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.status(), "ready");
});

test("a frequency limited friend read fails fast without retries", async () => {
    const rank = setup(500);
    rank.state.failFriendReads = 3;
    rank.state.friendFailError = {
        errCode: -13000,
        errMsg: "getFriendCloudStorage:fail meet frequency limit, please slow down and try later",
    };
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 1);
    assert.equal(rank.status(), "failed");
    assert.ok(rank.state.texts.includes("好友数据刷新太频繁，请稍后再试"));

    rank.state.failFriendReads = 0;
    rank.state.friendFailError = null;
    rank.show("show-history");
    await new Promise(setImmediate);
    assert.equal(rank.state.friendReads, 2);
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

    rank.state.canvas = { width: 636, height: 680 };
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

test("the fixed self row draws the actual friend rank without a KV writeback", async () => {
    const rank = setup(200);
    rank.state.friendData = [
        friendEntry("小美", 300),
        friendEntry("我自己", 200, { isSelfUser: true }),
    ];
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.ok(rank.state.texts.includes("我自己"));
    assert.ok(rank.state.texts.includes("2"));
    assert.ok(rank.state.texts.includes("200 分"));
    assert.equal(rank.state.writes, 0);
});

test("the settlement preview draws a self row with its full-list rank", async () => {
    const rank = setup(200);
    rank.state.canvas = { width: 588, height: 338 };
    rank.state.friendData = [
        friendEntry("小美", 500),
        friendEntry("阿明", 400),
        friendEntry("小林", 300),
        friendEntry("我自己", 200, { isSelfUser: true }),
    ];
    rank.show("show-preview");
    await new Promise(setImmediate);
    assert.ok(rank.state.texts.includes("我自己"));
    assert.ok(rank.state.texts.includes("4"));
    assert.ok(rank.state.texts.includes("200 分"));
    assert.equal(rank.state.writes, 0);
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
    assert.ok(rank.state.texts.includes("2"));
    assert.ok(rank.state.texts.includes("我"));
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
    assert.ok(rank.state.texts.includes("2"));
});

test("an unlisted player draws their own weekly score and a dash", async () => {
    const rank = setup(200);
    rank.state.friendData = [
        friendEntry("小美", 300, { openid: "friend-open-id" }),
    ];
    rank.state.selfInfo = {
        openId: "self-open-id",
        nickName: "我自己",
    };
    rank.show("show-week");
    await new Promise(setImmediate);
    assert.equal(rank.status(), "ready");
    assert.deepEqual(rank.state.readKeyLists.at(-1), ["mgrank"]);
    assert.ok(rank.state.texts.includes("我自己"));
    assert.ok(rank.state.texts.includes("—"));
    assert.ok(rank.state.texts.includes("200 分"));
    assert.equal(rank.state.writes, 0);
});

test("an unlisted player reads their lifetime score for the history row", async () => {
    const rank = setup(200);
    rank.state.totalKv = JSON.stringify({ wxgame: { score: 760 } });
    rank.state.friendData = [];
    rank.state.selfInfo = { nickName: "我自己" };
    rank.show("show-history");
    await new Promise(setImmediate);
    assert.deepEqual(rank.state.readKeyLists.at(-1), ["mgrank_total"]);
    assert.ok(rank.state.texts.includes("我自己"));
    assert.ok(rank.state.texts.includes("—"));
    assert.ok(rank.state.texts.includes("760 分"));
});

function historyFriendEntry(name, score, extra = {}) {
    return {
        nickname: name,
        KVDataList: [
            {
                key: "mgrank_total",
                value: JSON.stringify({ wxgame: { score } }),
            },
        ],
        ...extra,
    };
}

function twelveHistoryFriends() {
    return Array.from({ length: 12 }, (_, index) =>
        historyFriendEntry(`好友${index + 1}`, 600 - index * 10),
    );
}

test("the history board paginates friends beyond the first five rows", async () => {
    const rank = setup(200);
    rank.state.friendData = twelveHistoryFriends();
    rank.show("show-history");
    await new Promise(setImmediate);
    assert.equal(rank.status(), "ready");
    assert.ok(rank.state.texts.includes("1 / 3 页"));
    assert.ok(rank.state.texts.includes("好友1"));
    assert.ok(!rank.state.texts.includes("好友6"));
});

test("history pages clamp at both ends and redraw the visible rows", async () => {
    const rank = setup(200);
    rank.state.friendData = twelveHistoryFriends();
    rank.show("show-history");
    await new Promise(setImmediate);

    let drawn = rank.state.texts.length;
    rank.show("rank-page", { delta: 1 });
    const secondPage = rank.state.texts.slice(drawn);
    assert.ok(secondPage.includes("2 / 3 页"));
    assert.ok(secondPage.includes("好友6"));
    assert.ok(!secondPage.includes("好友5"));
    for (const rankText of ["6", "7", "8", "9", "10"]) {
        assert.ok(secondPage.includes(rankText), `missing rank ${rankText}`);
    }

    drawn = rank.state.texts.length;
    rank.show("rank-page", { delta: 9 });
    const thirdPage = rank.state.texts.slice(drawn);
    assert.ok(thirdPage.includes("3 / 3 页"));
    for (const rankText of ["11", "12"]) {
        assert.ok(thirdPage.includes(rankText), `missing rank ${rankText}`);
    }

    rank.show("rank-page", { delta: -1 });
    rank.show("rank-page", { delta: -1 });
    rank.show("rank-page", { delta: -9 });
    assert.ok(rank.state.texts.slice(drawn).includes("1 / 3 页"));
});

test("rank-page is ignored for boards without pagination", async () => {
    const rank = setup(200);
    rank.state.friendData = [friendEntry("小美", 300)];
    rank.show("show-week");
    await new Promise(setImmediate);
    const drawn = rank.state.texts.length;
    rank.show("rank-page", { delta: 1 });
    assert.equal(rank.state.texts.length, drawn);
});

test("reopening the history board resets to the first page", async () => {
    const rank = setup(200);
    rank.state.friendData = twelveHistoryFriends();
    rank.show("show-history");
    await new Promise(setImmediate);
    rank.show("rank-page", { delta: 1 });
    assert.ok(rank.state.texts.includes("2 / 3 页"));

    const drawn = rank.state.texts.length;
    rank.show("show-history");
    await new Promise(setImmediate);
    assert.ok(rank.state.texts.slice(drawn).includes("1 / 3 页"));
    assert.ok(!rank.state.texts.slice(drawn).includes("2 / 3 页"));
});
