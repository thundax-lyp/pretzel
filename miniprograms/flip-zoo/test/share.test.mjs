import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { compileFunction } from "node:vm";
import ts from "typescript";

function compileModule(file) {
    const { outputText } = ts.transpileModule(
        readFileSync(new URL(file, import.meta.url), "utf8"),
        {
            compilerOptions: {
                module: ts.ModuleKind.CommonJS,
                target: ts.ScriptTarget.ES2020,
                experimentalDecorators: true,
            },
        },
    );
    return compileFunction(outputText, [
        "exports",
        "require",
        "wx",
        "GameGlobal",
    ]);
}

const compileScreen = compileModule("../assets/scripts/scene/start-screen.ts");
const compilePlatform = compileModule(
    "../assets/scripts/services/wechat-platform.ts",
);

test("rewarded ads use relative weights once per request, including show retries", async (t) => {
    const ads = {
        shortId: "short",
        longId: "long",
        shortWeight: 9,
        longWeight: 1,
    };
    const ids = [];
    const platform = {};
    compilePlatform(
        platform,
        () => ({ WECHAT: true }),
        {
            createRewardedVideoAd({ adUnitId }) {
                ids.push(adUnitId);
                let loaded = false;
                return {
                    onClose(fn) {
                        this.close = fn;
                    },
                    onError() {},
                    destroy() {},
                    async load() {
                        loaded = true;
                    },
                    async show() {
                        if (!loaded) throw new Error("load first");
                        this.close({ isEnded: true });
                    },
                };
            },
        },
        { flipZooRewardedAds: ads },
    );
    let draw = 0.899;
    const random = t.mock.method(Math, "random", () => draw);
    const watch = () =>
        new Promise((resolve) => platform.watchRewardedVideo(resolve));
    assert.equal(await watch(), "completed");
    draw = 0.9;
    assert.equal(await watch(), "completed");
    assert.equal(random.mock.callCount(), 2);
    ads.longWeight = 0;
    assert.equal(await watch(), "completed");
    ads.shortWeight = 0;
    assert.equal(await watch(), "failed");
    ads.longWeight = 1;
    draw = 0;
    assert.equal(await watch(), "completed");
    ads.shortWeight = 9;
    delete ads.shortId;
    assert.equal(await watch(), "completed");
    assert.deepEqual(ids, ["short", "long", "short", "long", "long"]);
});

function loadScreen(imports, wx, gameGlobal) {
    const platform = {};
    const exports = {};
    const require = (name) =>
        imports[name] ??
        (name === "./cloud-health"
            ? { hasCloudEnvironment: () => true }
            : name === "./share-tracking"
              ? {
                    recordShareClick: () => "share_channel=test-channel",
                }
              : {});
    compilePlatform(platform, require, wx, gameGlobal);
    compileScreen(exports, (name) =>
        name === "../services/wechat-platform" ? platform : require(name),
    );
    return new exports.FlipZooStartScreen();
}

test("in-game and menu sharing use the default card without mutating the round", () => {
    const calls = [];
    const card = {
        title: "来翻牌",
        imageUrlId: "default",
        imageUrl: "https://example.com/share.png",
    };
    const imports = {
        cc: {
            Component: class {},
            _decorator: { ccclass: () => (target) => target },
        },
        "cc/env": { WECHAT: true },
        "../services/board-api": { createBoardApi() {} },
    };
    const screen = loadScreen(
        imports,
        { shareAppMessage: (card) => calls.push(card) },
        { flipZooShareCard: card },
    );
    screen.round = Object.freeze({ status: "lost", slotCapacity: 7 });
    screen.share();
    const tracked = { ...card, query: "share_channel=test-channel" };
    assert.deepEqual(calls, [tracked]);
    assert.deepEqual(screen.round, { status: "lost", slotCapacity: 7 });
    screen.overlay = { name: "RoundResult" };
    assert.deepEqual(screen.shareFromMenu(), tracked);
    screen.round = Object.freeze({ status: "won", slotCapacity: 7 });
    assert.deepEqual(screen.shareFromMenu(), tracked);
    screen.share();
    assert.deepEqual(calls, [tracked, tracked]);
    screen.overlay = { name: "Leaderboard" };
    assert.deepEqual(screen.shareFromMenu(), tracked);
});

for (const prop of ["undo", "peek", "remove"]) {
    test(`tapping unclaimed ${prop} requests an ad, retries failure and grants once`, async () => {
        let calls = 0;
        const notices = [];
        const screen = loadScreen(
            {
                cc: {
                    Component: class {},
                    _decorator: { ccclass: () => (target) => target },
                },
                "cc/env": { WECHAT: true },
                "../services/board-api": { createBoardApi() {} },
                "../gameplay/round": { PROP_LABELS: { [prop]: prop } },
            },
            {
                createRewardedVideoAd() {
                    if (++calls === 1) throw Error("unavailable");
                    return {
                        onClose(fn) {
                            this.close = fn;
                        },
                        onError() {},
                        async show() {
                            this.close({ isEnded: true });
                        },
                        destroy() {},
                    };
                },
                showToast: ({ title }) => notices.push(title),
            },
            {
                flipZooRewardedAds: {
                    longId: "test",
                    shortWeight: 90,
                    longWeight: 10,
                },
            },
        );
        let grants = 0;
        screen.round = {
            status: "playing",
            canClaimProp: () => grants === 0,
            claimProp: () => (++grants, true),
            propUsesLeft: () => 0,
        };
        screen.openOverlay = () =>
            assert.fail("Ads must not open a confirmation dialog");
        screen.refresh = () => {};
        screen.message = {};
        screen.fragmentRound = { actions: [] };
        screen.onPropTouch(prop);
        await Promise.resolve();
        assert.deepEqual(notices, ["广告暂时不可用，请重试"]);
        assert.equal(grants, 0);
        screen.onPropTouch(prop);
        screen.onPropTouch(prop);
        assert.equal(calls, 2);
        assert.equal(grants, 1);
        assert.deepEqual(screen.fragmentRound.actions, ["claim:" + prop]);
    });
}

async function rewardFixture() {
    const rules = await import("../assets/scripts/gameplay/round.ts");
    const ads = [];
    const notices = [];
    const screen = loadScreen(
        {
            cc: {
                Component: class {},
                _decorator: { ccclass: () => (target) => target },
            },
            "cc/env": { WECHAT: true },
            "../services/board-api": { createBoardApi() {} },
            "../gameplay/round": rules,
        },
        {
            createRewardedVideoAd({ adUnitId }) {
                assert.equal(adUnitId, "test");
                const ad = {
                    onClose(fn) {
                        this.close = fn;
                    },
                    onError(fn) {
                        this.fail = fn;
                    },
                    async show() {},
                    destroy() {
                        this.destroyed = true;
                    },
                };
                ads.push(ad);
                return ad;
            },
        },
        {
            flipZooRewardedAds: {
                longId: "test",
                shortWeight: 90,
                longWeight: 10,
            },
        },
    );
    Object.assign(screen, {
        round: new rules.Round(
            2,
            "C",
            undefined,
            () => 0.5,
            undefined,
            true,
            undefined,
            true,
        ),
        refresh() {},
        platformNotice: (text) => notices.push(text),
        message: {},
        fragmentRound: { actions: [] },
    });
    return { screen, ads, notices, rules };
}

test("only completed ads unlock a slot or grant one prop, even with repeated taps and callbacks", async () => {
    const { screen, ads, rules, notices } = await rewardFixture();
    screen.onSlotTouch(6);
    screen.onSlotTouch(6);
    assert.equal(ads.length, 1);
    ads[0].close({ isEnded: false });
    assert.equal(screen.round.slotCapacity, 6);
    screen.onSlotTouch(6);
    ads[1].fail();
    ads[1].close({ isEnded: true });
    assert.equal(screen.round.slotCapacity, 6);
    assert.equal(notices.length, 2);
    screen.onSlotTouch(6);
    ads[2].close({ isEnded: true });
    assert.equal(screen.round.slotCapacity, 7);
    for (const prop of rules.PROPS) {
        screen.onPropTouch(prop);
        ads.at(-1).close();
        assert.equal(screen.round.canClaimProp(prop), true);
        screen.onPropTouch(prop);
        const ad = ads.at(-1);
        ad.close({ isEnded: true });
        ad.close({ isEnded: true });
        assert.equal(screen.round.propUsesLeft(prop), 1);
    }
    assert.deepEqual(screen.fragmentRound.actions, [
        rules.SHARE_SLOT_ACTION,
        ...rules.PROPS.map((p) => "claim:" + p),
    ]);
    assert.ok(ads.every((ad) => ad.destroyed));
});

test("revival requires a completed video for the current result", async () => {
    const { screen, ads } = await rewardFixture();
    screen.round = { canRevive: true };
    let grants = 0;
    screen.completeRevive = () => grants++;
    const dialog = (screen.overlay = {});
    screen.requestRevive(dialog);
    ads[0].close({ isEnded: false });
    screen.requestRevive(dialog);
    screen.overlay = {};
    ads[1].close({ isEnded: true });
    assert.equal(grants, 0);
    screen.requestRevive(screen.overlay);
    ads[2].close({ isEnded: true });
    ads[2].close({ isEnded: true });
    assert.equal(grants, 1);
});

test("revival records once, animates every triple, and finishes only after the tray clears", async () => {
    const rules = await import("../assets/scripts/gameplay/round.ts");
    const imports = {
        cc: {
            Component: class {},
            _decorator: { ccclass: () => (target) => target },
        },
        "cc/env": { WECHAT: true },
        "../services/board-api": { createBoardApi() {} },
        "../gameplay/round": rules,
    };
    const screen = loadScreen(imports, {}, {});
    const round = new rules.Round(
        2,
        "C",
        [0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2],
        undefined,
        [[[0, 0, 12, 1]]],
        true,
        [
            [2, 3],
            [4, 5],
        ],
        true,
    );
    for (const id of [0, 1, 6, 7, 9, 10]) round.take(id);
    assert.equal(round.status, "lost");
    screen.round = round;
    const result = {};
    screen.overlay = result;
    screen.message = {};
    screen.fragmentRound = { id: "round", actions: [] };
    screen.closeOverlay = () => {
        screen.overlay = undefined;
    };
    const flights = [];
    const matches = [];
    const finishes = [];
    const boardRefreshes = [];
    screen.refreshBoard = () => {
        boardRefreshes.push(
            round.cards
                .filter((card) => round.isOnBoard(card))
                .map((card) => card.id),
        );
    };
    screen.flyCardToSlot = (card, slot, landed, _lifted, stackLevel = 0) => {
        flights.push(card.id);
        assert.ok(slot < round.slotCapacity);
        landed(stackLevel ? { node: { destroy() {} } } : undefined);
    };
    screen.refreshSlots = (kinds) =>
        assert.ok(kinds.length <= round.slotCapacity);
    screen.playMatch = (kind, indices, stacked = []) => {
        assert.equal(indices.length + stacked.length, 3);
        matches.push(kind);
    };
    const scheduled = [];
    screen.scheduleOnce = (callback) => scheduled.push(callback);
    screen.finishAction = () => finishes.push(round.status);
    screen.completeRevive(result, round);
    assert.equal(screen.animatingCards, true);
    assert.deepEqual(finishes, []);
    screen.completeRevive(result, round);
    assert.deepEqual(screen.fragmentRound.actions, [rules.REVIVE_ACTION]);
    assert.deepEqual(boardRefreshes, [[]]);
    while (scheduled.length) scheduled.shift()();
    assert.deepEqual(flights, [2, 3, 4, 5, 8, 11]);
    assert.deepEqual(matches, [0, 0, 1, 2]);
    assert.deepEqual(finishes, ["won"]);
    assert.equal(screen.animatingCards, false);
    assert.equal(round.slots.length, 0);
});

test("menu and direct sharing each create one tracked channel, including failed picker calls", () => {
    let ready;
    let handler;
    let stopped = 0;
    let clicks = 0;
    const sent = [];
    const wx = {
        hideShareMenu() {},
        showShareMenu() {},
        onShareAppMessage: (callback) => (handler = callback),
        offShareAppMessage: () => (handler = undefined),
        shareAppMessage: (card) => sent.push(card),
    };
    const exports = {};
    compilePlatform(
        exports,
        (name) =>
            name === "cc/env"
                ? { WECHAT: true }
                : {
                      recordShareClick: () =>
                          `share_channel=${String(++clicks).padStart(32, "0")}`,
                      hasCloudEnvironment: () => true,
                      startShareTracking(callback) {
                          ready = callback;
                          return () => stopped++;
                      },
                  },
        wx,
        {},
    );
    const menu = () => exports.trackedShareCard();
    exports.enableShareMenu(menu);
    assert.equal(handler, undefined);
    ready();
    const first = handler();
    const second = handler();
    assert.notEqual(first.query, second.query);
    assert.equal(exports.openShare(), "opened");
    assert.equal(clicks, 3);
    assert.equal(sent.length, 1);
    wx.shareAppMessage = () => {
        throw Error("cancelled/unavailable");
    };
    assert.equal(exports.openShare(), "failed");
    assert.equal(clicks, 4);
    exports.disableShareMenu(menu);
    assert.equal(handler, undefined);
    assert.equal(stopped, 1);
});

test("a second-level round reports one leaderboard win even if its finish callback repeats; tutorial clears do not count", () => {
    const messages = [];
    const screen = loadScreen(
        {
            cc: {
                Component: class {},
                _decorator: { ccclass: () => (target) => target },
            },
            "cc/env": { WECHAT: true },
            "../services/board-api": { createBoardApi() {} },
            "../ui/nodes": { color: (value) => value },
        },
        {
            getOpenDataContext: () => ({
                postMessage: (message) => messages.push(message),
            }),
        },
        {},
    );
    screen.message = {};
    screen.refresh = () => {};
    screen.showResult = () => {};
    screen.scheduleOnce = () => {};
    screen.round = { level: 2, status: "won" };
    screen.finishAction(false);
    screen.finishAction(false);
    assert.deepEqual(
        messages.map((message) => message.action),
        ["record-win"],
    );
    screen.round = { level: 1, status: "won" };
    screen.finishAction(false);
    assert.equal(messages.length, 1);
});

for (const capacity of [6, 7]) {
    for (const empty of [0, 1]) {
        test(`revival stacks matching cards with ${capacity} slots and ${empty} free, preserving every waiting card`, async () => {
            const rules = await import("../assets/scripts/gameplay/round.ts");
            const occupied = capacity - empty;
            const kinds = Array.from({ length: occupied * 3 }, (_, id) =>
                Math.floor(id / 3),
            );
            const round = new rules.Round(
                2,
                "C",
                kinds,
                undefined,
                [[[0, 0, kinds.length, 1]]],
                true,
                Array.from({ length: occupied }, (_, kind) => [
                    kind * 3 + 1,
                    kind * 3 + 2,
                ]),
                true,
            );
            if (capacity === 7) round.unlockNextSlot();
            for (let kind = 0; kind < occupied; kind++) round.take(kind * 3);
            assert.equal(round.status, "lost");
            assert.equal(round.slots.length, occupied);
            const screen = loadScreen(
                {
                    cc: {
                        Component: class {},
                        _decorator: { ccclass: () => (target) => target },
                    },
                    "cc/env": { WECHAT: true },
                    "../services/board-api": { createBoardApi() {} },
                    "../gameplay/round": rules,
                },
                {},
                {},
            );
            const result = {};
            Object.assign(screen, {
                round,
                overlay: result,
                message: {},
                fragmentRound: { actions: [] },
            });
            screen.closeOverlay = () => (screen.overlay = undefined);
            screen.refreshBoard = () => {};
            const scheduled = [];
            const stacks = new Set();
            let visible = [];
            let expectedCards = occupied;
            let stackFlights = 0;
            let matches = 0;
            let finishes = 0;
            screen.refreshSlots = (frame) => {
                assert.ok(
                    frame.length <= capacity,
                    "must never use locked or extra slots",
                );
                visible = [...frame];
                assert.equal(
                    frame.filter((kind) => kind !== undefined).length +
                        stacks.size,
                    expectedCards,
                );
            };
            screen.flyCardToSlot = (
                card,
                slot,
                landed,
                _lifted,
                stackLevel = 0,
            ) => {
                assert.equal(screen.animatingCards, true);
                assert.ok(slot < capacity);
                expectedCards++;
                let stacked;
                if (stackLevel) {
                    assert.equal(
                        visible[slot],
                        card.kind,
                        "only stack onto the same kind",
                    );
                    stackFlights++;
                    stacked = {
                        node: { destroy: () => stacks.delete(stacked) },
                    };
                    stacks.add(stacked);
                }
                landed(stacked);
            };
            screen.playMatch = (kind, indices, stacked = []) => {
                assert.equal(indices.length + stacked.length, 3);
                assert.ok(indices.every((slot) => visible[slot] === kind));
                assert.equal(stacked.length, stacks.size);
                expectedCards -= 3;
                matches++;
            };
            screen.scheduleOnce = (callback) => scheduled.push(callback);
            screen.finishAction = () => finishes++;
            screen.completeRevive(result, round);
            assert.equal(finishes, 0);
            while (scheduled.length) scheduled.shift()();
            assert.ok(stackFlights > 0);
            assert.equal(matches, occupied);
            assert.equal(expectedCards, 0);
            assert.equal(stacks.size, 0);
            assert.equal(finishes, 1);
            assert.equal(screen.animatingCards, false);
            assert.equal(round.slotCapacity, capacity);
            assert.equal(round.slots.length, 0);
            assert.deepEqual(screen.fragmentRound.actions, [
                rules.REVIVE_ACTION,
            ]);
        });
    }
}

test("Web Demo claims props and unlocks slots directly without a share or ad confirmation", async () => {
    const rules = await import("../assets/scripts/gameplay/round.ts");
    let nativeShares = 0;
    const screen = loadScreen(
        {
            cc: {
                Component: class {},
                _decorator: { ccclass: () => (target) => target },
            },
            "cc/env": { WECHAT: false },
            "../services/board-api": { createBoardApi() {} },
            "../gameplay/round": rules,
        },
        { shareAppMessage: () => nativeShares++ },
        {},
    );
    const round = new rules.Round(
        2,
        "C",
        undefined,
        () => 0.5,
        undefined,
        true,
    );
    Object.assign(screen, {
        round,
        message: {},
        fragmentRound: { actions: [] },
    });
    screen.openOverlay = () =>
        assert.fail("Web simulation must execute directly");
    screen.refresh = () => {};
    for (const prop of rules.PROPS) {
        screen.onPropTouch(prop);
        assert.equal(round.canClaimProp(prop), false);
        assert.equal(round.propUsesLeft(prop), 1);
    }
    assert.equal(round.slotCapacity, 5);
    screen.onSlotTouch(6);
    assert.equal(round.slotCapacity, 5, "unlock slots in order");
    screen.onSlotTouch(5);
    assert.equal(round.slotCapacity, 6);
    screen.onSlotTouch(6);
    assert.equal(round.slotCapacity, 7);
    assert.equal(nativeShares, 0);
    assert.deepEqual(screen.fragmentRound.actions, [
        ...rules.PROPS.map((prop) => "claim:" + prop),
        rules.SHARE_SLOT_ACTION,
        rules.SHARE_SLOT_ACTION,
    ]);
});

test("WeChat without a cloud environment shares and enables its menu without inventing an identity", () => {
    const platform = {};
    let menu;
    let tracking = 0;
    let records = 0;
    let shows = 0;
    const sent = [];
    const card = { title: "邀请", query: "existing=value" };
    compilePlatform(
        platform,
        (name) =>
            ({
                "cc/env": { WECHAT: true },
                "./cloud-health": { hasCloudEnvironment: () => false },
                "./share-tracking": {
                    recordShareClick() {
                        records++;
                        throw Error("Share identity is not ready");
                    },
                    startShareTracking() {
                        tracking++;
                    },
                },
            })[name],
        {
            shareAppMessage: (data) => sent.push(data),
            onShareAppMessage: (handler) => (menu = handler),
            offShareAppMessage: () => (menu = undefined),
            showShareMenu: () => shows++,
            hideShareMenu() {},
        },
        { flipZooShareCard: card },
    );
    const handler = () => platform.trackedShareCard();
    platform.enableShareMenu(handler);
    assert.equal(shows, 1);
    assert.deepEqual(menu(), card);
    assert.equal(platform.openShare(), "opened");
    assert.equal(records, 0);
    assert.equal(tracking, 0);
    assert.deepEqual(sent, [card]);
    platform.disableShareMenu(handler);
    assert.equal(menu, undefined);
});

test("configured cloud sharing never bypasses identity readiness", () => {
    const platform = {};
    let ready;
    let identityReady = false;
    let nativeShares = 0;
    let menu;
    compilePlatform(
        platform,
        (name) =>
            ({
                "cc/env": { WECHAT: true },
                "./cloud-health": { hasCloudEnvironment: () => true },
                "./share-tracking": {
                    recordShareClick() {
                        if (!identityReady)
                            throw Error("Share identity is not ready");
                        return "share_channel=" + "a".repeat(32);
                    },
                    startShareTracking(callback) {
                        ready = callback;
                        return () => {};
                    },
                },
            })[name],
        {
            shareAppMessage: () => nativeShares++,
            hideShareMenu() {},
            showShareMenu() {},
            onShareAppMessage: (handler) => (menu = handler),
        },
        {},
    );
    platform.enableShareMenu(() => platform.trackedShareCard());
    assert.equal(menu, undefined);
    assert.equal(platform.openShare(), "failed");
    assert.equal(nativeShares, 0);
    identityReady = true;
    ready();
    assert.equal(menu().query, "share_channel=" + "a".repeat(32));
    assert.equal(platform.openShare(), "opened");
    assert.equal(nativeShares, 1);
});

test("show retries after loading and cancellation suppresses late callbacks", async () => {
    const platform = {};
    const calls = [];
    let close;
    compilePlatform(
        platform,
        (name) => (name === "cc/env" ? { WECHAT: true } : {}),
        {
            createRewardedVideoAd: () => ({
                onClose(fn) {
                    close = fn;
                },
                onError() {},
                async show() {
                    calls.push("show");
                    if (calls.length === 1) throw Error("load first");
                },
                async load() {
                    calls.push("load");
                },
                destroy() {
                    calls.push("destroy");
                },
            }),
        },
        {
            flipZooRewardedAds: {
                longId: "test",
                shortWeight: 90,
                longWeight: 10,
            },
        },
    );
    const cancel = platform.watchRewardedVideo((status) => calls.push(status));
    await new Promise((resolve) => setImmediate(resolve));
    cancel();
    close({ isEnded: true });
    assert.deepEqual(calls, ["show", "load", "show", "destroy"]);
});
