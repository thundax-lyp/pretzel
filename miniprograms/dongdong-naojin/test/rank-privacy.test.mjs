import assert from "node:assert/strict";
import { test } from "node:test";

const moduleUrl = new URL(
    "../assets/scripts/platform/wx-rank.ts",
    import.meta.url,
).href;

async function load(name) {
    // 授权结果缓存在模块内，用查询串隔离每个用例的模块实例。
    return import(`${moduleUrl}?case=${name}`);
}

test("environments without privacy authorization are allowed through", async () => {
    globalThis.wx = {};
    const { authorizeRankPrivacy } = await load("no-api");
    assert.equal(await authorizeRankPrivacy(), true);
});

test("concurrent callers share a single privacy request", async () => {
    const pending = [];
    globalThis.wx = {
        requirePrivacyAuthorize({ success }) {
            pending.push(success);
        },
    };
    const { authorizeRankPrivacy } = await load("concurrent");
    const first = authorizeRankPrivacy();
    const second = authorizeRankPrivacy();
    // 授权前会先异步读取隐私设置，这里等一次微任务让弹窗调用发出。
    await new Promise(setImmediate);
    assert.equal(pending.length, 1);
    pending[0]();
    assert.equal(await first, true);
    assert.equal(await second, true);
    assert.equal(await authorizeRankPrivacy(), true);
    assert.equal(pending.length, 1);
});

test("an already granted setting skips the popup", async () => {
    let prompts = 0;
    globalThis.wx = {
        getPrivacySetting({ success }) {
            success({ needAuthorization: false });
        },
        requirePrivacyAuthorize() {
            prompts += 1;
        },
    };
    const { authorizeRankPrivacy } = await load("already-granted");
    assert.equal(await authorizeRankPrivacy(), true);
    assert.equal(prompts, 0);
});

test("authorization wakes the popup automatically when consent is needed", async () => {
    let granted = false;
    globalThis.wx = {
        getPrivacySetting({ success }) {
            success({ needAuthorization: !granted });
        },
        requirePrivacyAuthorize({ success }) {
            granted = true;
            success();
        },
    };
    const { authorizeRankPrivacy } = await load("auto-prompt");
    assert.equal(await authorizeRankPrivacy(), true);
    assert.equal(granted, true);
});

test("environments without a prompt API cannot ask for authorization", async () => {
    globalThis.wx = {
        getPrivacySetting({ success }) {
            success({ needAuthorization: true });
        },
    };
    const { authorizeRankPrivacy } = await load("no-prompt-api");
    assert.equal(await authorizeRankPrivacy(), false);
});

test("inspect reports the prerequisites for waking the popup", async () => {
    globalThis.wx = {
        getOpenDataContext: () => ({ postMessage() {} }),
        getPrivacySetting({ success }) {
            success({ needAuthorization: true });
        },
        requirePrivacyAuthorize() {},
    };
    const { inspectRankPrivacy } = await load("inspect");
    assert.deepEqual(await inspectRankPrivacy(), {
        openDataAvailable: true,
        canPrompt: true,
        canReadSetting: true,
        needAuthorization: true,
    });
});

test("a lagging privacy setting does not block the leaderboard", async () => {
    globalThis.wx = {
        requirePrivacyAuthorize({ success }) {
            success();
        },
        getPrivacySetting({ success }) {
            success({ needAuthorization: true });
        },
    };
    const { authorizeRankPrivacy } = await load("setting-lag");
    assert.equal(await authorizeRankPrivacy(), true);
});

test("a rejected privacy request is asked again on retry", async () => {
    const pending = [];
    globalThis.wx = {
        requirePrivacyAuthorize({ success, fail }) {
            pending.push({ success, fail });
        },
    };
    const { authorizeRankPrivacy } = await load("retry");
    const first = authorizeRankPrivacy();
    await new Promise(setImmediate);
    pending[0].fail({
        errno: 104,
        errMsg: "privacy permission is not authorized",
    });
    assert.equal(await first, false);

    const retry = authorizeRankPrivacy();
    await new Promise(setImmediate);
    assert.equal(pending.length, 2);
    pending[1].success();
    assert.equal(await retry, true);
});
