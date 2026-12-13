import assert from "node:assert/strict";
import { test } from "node:test";

const moduleUrl = new URL(
    "../assets/scripts/platform/wx-privacy.ts",
    import.meta.url,
).href;

async function load(name) {
    // 监听注册状态缓存在模块内，用查询串隔离每个用例的模块实例。
    return import(`${moduleUrl}?case=${name}`);
}

test("privacy events are forwarded to the registered presenter", async () => {
    let listener = null;
    globalThis.wx = {
        onNeedPrivacyAuthorization(next) {
            listener = next;
        },
    };
    const { setPrivacyPresenter } = await load("presenter");
    const seen = [];
    setPrivacyPresenter((requester) => seen.push(requester));

    const results = [];
    listener((result) => results.push(result), {
        referrer: "getFriendCloudStorage",
    });
    assert.equal(seen.length, 1);
    assert.equal(seen[0].referrer, "getFriendCloudStorage");

    seen[0].expose();
    seen[0].agree();
    assert.deepEqual(results, [
        { event: "exposureAuthorization" },
        { event: "agree" },
    ]);
});

test("a declined authorization is reported as disagree", async () => {
    let listener = null;
    globalThis.wx = {
        onNeedPrivacyAuthorization(next) {
            listener = next;
        },
    };
    const { setPrivacyPresenter } = await load("decline");
    let requester = null;
    setPrivacyPresenter((next) => {
        requester = next;
    });

    const results = [];
    listener((result) => results.push(result));
    requester.disagree();
    assert.deepEqual(results, [{ event: "disagree" }]);
});

test("events without a presenter are denied instead of staying pending", async () => {
    let listener = null;
    globalThis.wx = {
        onNeedPrivacyAuthorization(next) {
            listener = next;
        },
    };
    const { setPrivacyPresenter, clearPrivacyPresenter } =
        await load("no-presenter");
    const presenter = () => undefined;
    setPrivacyPresenter(presenter);
    clearPrivacyPresenter(presenter);

    const results = [];
    listener((result) => results.push(result));
    assert.deepEqual(results, [{ event: "disagree" }]);
});

test("authorization is primed only while consent is missing", async () => {
    let prompts = 0;
    globalThis.wx = {
        getPrivacySetting({ success }) {
            success({ needAuthorization: false });
        },
        requirePrivacyAuthorize() {
            prompts += 1;
        },
    };
    const { primePrivacyAuthorization } = await load("prime-granted");
    primePrivacyAuthorization();
    await new Promise(setImmediate);
    assert.equal(prompts, 0);
});
