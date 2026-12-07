import assert from "node:assert/strict";
import { test } from "node:test";
import {
    classifyEnvironment,
    readWxEnvVersion,
} from "../assets/scripts/platform/dev-env.ts";

test("release 环境隐藏调试入口", () => {
    assert.equal(classifyEnvironment("release"), false);
});

test("develop / trial 环境显示调试入口", () => {
    assert.equal(classifyEnvironment("develop"), true);
    assert.equal(classifyEnvironment("trial"), true);
});

test("非微信 Web 环境或未知版本号视为开发环境", () => {
    assert.equal(classifyEnvironment(null), true);
    assert.equal(classifyEnvironment(undefined), true);
    assert.equal(classifyEnvironment("unknown"), true);
});

test("readWxEnvVersion 读取微信 envVersion", () => {
    const original = globalThis.wx;
    try {
        globalThis.wx = {
            getAccountInfoSync: () => ({
                miniProgram: { envVersion: "develop" },
            }),
        };
        assert.equal(readWxEnvVersion(), "develop");
        globalThis.wx = {
            getAccountInfoSync: () => ({
                miniProgram: { envVersion: "release" },
            }),
        };
        assert.equal(readWxEnvVersion(), "release");
    } finally {
        if (original === undefined) delete globalThis.wx;
        else globalThis.wx = original;
    }
});

test("readWxEnvVersion 在无 wx、缺接口或抛错时返回 null", () => {
    const original = globalThis.wx;
    try {
        delete globalThis.wx;
        assert.equal(readWxEnvVersion(), null);
        globalThis.wx = {};
        assert.equal(readWxEnvVersion(), null);
        globalThis.wx = {
            getAccountInfoSync: () => {
                throw new Error("boom");
            },
        };
        assert.equal(readWxEnvVersion(), null);
    } finally {
        if (original === undefined) delete globalThis.wx;
        else globalThis.wx = original;
    }
});
