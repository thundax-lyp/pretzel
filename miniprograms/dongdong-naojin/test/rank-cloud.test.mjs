import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const source = readFileSync(
    new URL("../cloud-functions/dongdong-rank/index.js", import.meta.url),
    "utf8",
);
const batch = { batchId: "test-batch-id-0001", delta: 40 };

function setup() {
    let records = new Map();
    const faults = {};
    const sdk = {
        init() {},
        getWXContext: () => ({ OPENID: "player" }),
        database(options) {
            assert.equal(options.throwOnNotFound, false);
            return {
                collection(name) {
                    assert.equal(name, "dongdongRankTotal");
                    return {
                        doc(id) {
                            return {
                                async get() {
                                    return { data: records.get(id) ?? null };
                                },
                            };
                        },
                    };
                },
                async runTransaction(callback) {
                    const staged = new Map(records);
                    const result = await callback({
                        collection(name) {
                            assert.equal(name, "dongdongRankTotal");
                            return {
                                doc(id) {
                                    return {
                                        async get() {
                                            if (faults.read)
                                                throw new Error("read failed");
                                            return {
                                                data: staged.get(id) ?? null,
                                            };
                                        },
                                        async set({ data }) {
                                            staged.set(id, data);
                                        },
                                        async update({ data }) {
                                            if (faults.update)
                                                throw new Error(
                                                    "update failed",
                                                );
                                            assert.ok(staged.has(id));
                                            staged.set(id, {
                                                ...staged.get(id),
                                                ...data,
                                            });
                                        },
                                    };
                                },
                            };
                        },
                    });
                    records = staged;
                    if (faults.response) throw new Error("response lost");
                    return result;
                },
            };
        },
    };
    const exports = {};
    runInNewContext(source, {
        exports,
        require(name) {
            if (name === "node:crypto") return { createHash };
            assert.equal(name, "wx-server-sdk");
            return sdk;
        },
    });
    return {
        upload: exports.main,
        faults,
        seed: (total) => records.set("player", { total }),
        total: () => records.get("player")?.total,
        size: () => records.size,
    };
}

test("history transaction rolls back errors without overwriting an existing total", async () => {
    const cloud = setup();
    cloud.seed(100);
    for (const failure of ["read", "update"]) {
        cloud.faults[failure] = true;
        await assert.rejects(
            cloud.upload(batch),
            new RegExp(`${failure} failed`),
        );
        assert.equal(cloud.total(), 100);
        assert.equal(cloud.size(), 1);
        cloud.faults[failure] = false;
    }
    assert.equal((await cloud.upload(batch)).total, 140);
});

test("a committed history batch remains idempotent after losing the response", async () => {
    const cloud = setup();
    cloud.faults.response = true;
    await assert.rejects(cloud.upload(batch), /response lost/);
    cloud.faults.response = false;
    assert.equal(cloud.total(), 40);
    const later = { batchId: "test-batch-id-0002", delta: 25 };
    assert.equal((await cloud.upload(later)).total, 65);
    assert.equal((await cloud.upload(batch)).total, 65);
    await assert.rejects(cloud.upload({ ...batch, delta: 41 }), /batch replay/);
    assert.equal((await cloud.upload({ action: "read-total" })).total, 65);
    assert.equal(cloud.size(), 3);
});
