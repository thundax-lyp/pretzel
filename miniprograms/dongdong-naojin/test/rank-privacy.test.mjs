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
    assert.equal(pending.length, 1);
    pending[0]();
    assert.equal(await first, true);
    assert.equal(await second, true);
    assert.equal(await authorizeRankPrivacy(), true);
    assert.equal(pending.length, 1);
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
    pending[0].fail({
        errno: 104,
        errMsg: "privacy permission is not authorized",
    });
    assert.equal(await first, false);

    const retry = authorizeRankPrivacy();
    assert.equal(pending.length, 2);
    pending[1].success();
    assert.equal(await retry, true);
});
