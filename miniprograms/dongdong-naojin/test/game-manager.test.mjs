import assert from "node:assert/strict";
import { test } from "node:test";
import { GameManager } from "../assets/scripts/core/game-manager.ts";
import { StorageManager } from "../assets/scripts/core/storage-manager.ts";

test("session score survives a page rebuild", () => {
    const first = new GameManager();
    first.resetSession();
    first.addSessionScore(120);
    first.addSessionScore(80);
    const second = new GameManager();
    assert.equal(second.restoreSessionScore(), 200);
    assert.equal(second.getSessionScore(), 200);
    first.resetSession();
});

test("commitSessionScore flushes the current session", () => {
    const manager = new GameManager();
    manager.resetSession();
    manager.addSessionScore(64);
    manager.commitSessionScore();
    const restored = new GameManager();
    assert.equal(restored.restoreSessionScore(), 64);
    manager.resetSession();
});

test("leaving mid-round keeps the score already earned", () => {
    const manager = new GameManager();
    manager.resetSession();
    manager.addSessionScore(150);
    manager.commitSessionScore();
    const nextPage = new GameManager();
    assert.equal(nextPage.restoreSessionScore(), 150);
    manager.resetSession();
});

test("non-positive scores are ignored", () => {
    const manager = new GameManager();
    manager.resetSession();
    manager.addSessionScore(0);
    manager.addSessionScore(-30);
    assert.equal(manager.getSessionScore(), 0);
    assert.equal(new GameManager().restoreSessionScore(), 0);
    manager.resetSession();
});

test("restore floors stored values and falls back to zero", () => {
    const values = new Map([["dongdong-naojin/session-score", 88.9]]);
    const backend = {
        get: (key) => values.get(key),
        set: (key, value) => values.set(key, value),
        remove: (key) => values.delete(key),
    };
    const manager = new GameManager(new StorageManager(backend));
    assert.equal(manager.restoreSessionScore(), 88);

    const emptyBackend = {
        get: () => undefined,
        set: () => undefined,
        remove: () => undefined,
    };
    const empty = new GameManager(new StorageManager(emptyBackend));
    assert.equal(empty.restoreSessionScore(), 0);
});

test("resetSession clears both memory and storage", () => {
    const manager = new GameManager();
    manager.addSessionScore(90);
    manager.resetSession();
    assert.equal(manager.getSessionScore(), 0);
    assert.equal(new GameManager().restoreSessionScore(), 0);
});
