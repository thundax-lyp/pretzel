import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const bridge = fs.readFileSync(
    new URL("../Assets/Plugins/MahjongWeChat.jslib", import.meta.url),
    "utf8",
);

function setup() {
    let saved;
    const writes = [];
    const messages = [];
    const library = {};
    const context = vm.createContext({
        LibraryManager: { library },
        mergeInto: Object.assign,
        wx: {
            getStorageSync: () => saved,
            setStorageSync: (_, value) => {
                saved = value;
            },
            setUserCloudStorage: (request) => writes.push(request),
        },
        window: {
            WXWASMSDK: {
                WXDataContextPostMessage: (message) => messages.push(message),
            },
        },
    });
    vm.runInContext(bridge, context);
    const platform = library.$MahjongPlatform;
    context.MahjongPlatform = platform;
    return { library, platform, writes, messages, wx: context.wx };
}

test("settlement waits for the latest clear write and sends only the current preview", async () => {
    const { library, platform, writes, messages } = setup();
    library.MahjongRecordClear();
    library.MahjongRank(0, 1);
    library.MahjongRank(0, 1);
    await Promise.resolve();

    assert.equal(writes.length, 1);
    assert.equal(messages.length, 0);
    assert.equal(JSON.parse(writes[0].KVDataList[0].value).score, 1);

    writes[0].complete();
    await platform.pending;

    assert.equal(messages.length, 1);
    assert.equal(messages[0].type, "mahjong-rank-preview");
});

test("closing the rank view suppresses a preview while the clear writes", async () => {
    const { library, platform, writes, messages } = setup();
    library.MahjongRecordClear();
    library.MahjongRank(0, 1);
    library.MahjongRankClose();
    await Promise.resolve();
    writes[0].complete();
    await platform.pending;
    assert.equal(messages.length, 0);
});

test("the preview can load without a write in progress", async () => {
    const { library, writes, messages } = setup();
    library.MahjongRank(0, 1);
    await Promise.resolve();
    assert.equal(writes.length, 0);
    assert.equal(messages[0].type, "mahjong-rank-preview");
});

test("a native share return is consumed once", () => {
    const { library, wx } = setup();
    let listener;
    wx.onShow = (callback) => {
        listener = callback;
    };
    wx.offShow = (callback) => assert.equal(callback, listener);
    wx.shareAppMessage = () => {};

    assert.equal(library.MahjongToolShareStart(), 1);
    assert.equal(library.MahjongToolShareStart(), 0);
    assert.equal(library.MahjongToolShareTakeReturn(), 0);
    listener();
    listener();
    assert.equal(library.MahjongToolShareTakeReturn(), 1);
    assert.equal(library.MahjongToolShareTakeReturn(), 0);
});

test("retry cancels the old listener and cannot credit a replacement share", () => {
    const { library, wx } = setup();
    let listener;
    let cancelled;
    wx.onShow = (callback) => {
        listener = callback;
    };
    wx.offShow = (callback) => {
        cancelled = callback;
    };
    wx.shareAppMessage = () => {};

    assert.equal(library.MahjongToolShareStart(), 1);
    const oldListener = listener;
    library.MahjongToolShareCancel();
    assert.equal(cancelled, oldListener);
    assert.equal(library.MahjongToolShareStart(), 1);
    oldListener();
    assert.equal(library.MahjongToolShareTakeReturn(), 0);
    listener();
    assert.equal(library.MahjongToolShareTakeReturn(), 1);
});
