import assert from "node:assert/strict";
import { test } from "node:test";
import { StorageManager } from "../assets/scripts/core/storage-manager.ts";
import {
    DEFAULT_SETTINGS,
    FONT_SCALES,
    scaleFontSize,
    SettingsStore,
} from "../assets/scripts/ui/settings-store.ts";

const SETTINGS_KEY = "dongdong-naojin/settings";

function createStorage(seed) {
    const map = new Map(seed === undefined ? [] : Object.entries(seed));
    return new StorageManager({
        get: (key) => map.get(key),
        set: (key, value) => map.set(key, value),
        remove: (key) => map.delete(key),
    });
}

test("empty storage falls back to default settings", () => {
    const store = new SettingsStore(createStorage());
    assert.deepEqual(store.get(), DEFAULT_SETTINGS);
    assert.equal(store.get().soundVolume, 80);
    assert.equal(store.get().musicVolume, 50);
    assert.equal(store.get().fontSize, "large");
});

test("settings persist across store instances", () => {
    const storage = createStorage();
    const store = new SettingsStore(storage);
    store.setVolume("sound", 35);
    store.setVolume("music", 5);
    store.setFontSize("small");

    const reloaded = new SettingsStore(storage).get();
    assert.deepEqual(reloaded, {
        fontSize: "small",
        soundVolume: 35,
        musicVolume: 5,
    });
});

test("invalid stored values are ignored", () => {
    const storage = createStorage({
        [SETTINGS_KEY]: {
            fontSize: "huge",
            soundVolume: "loud",
            musicVolume: 240,
        },
    });
    const settings = new SettingsStore(storage).get();
    assert.equal(settings.fontSize, "large");
    assert.equal(settings.soundVolume, 80);
    assert.equal(settings.musicVolume, 100);
});

test("non object payload is ignored", () => {
    const storage = createStorage({ [SETTINGS_KEY]: "broken" });
    assert.deepEqual(new SettingsStore(storage).get(), DEFAULT_SETTINGS);
});

test("volume input is clamped and rounded", () => {
    const store = new SettingsStore(createStorage());
    store.setVolume("sound", 118.6);
    assert.equal(store.get().soundVolume, 100);
    store.setVolume("sound", -4);
    assert.equal(store.get().soundVolume, 0);
    store.setVolume("music", 42.4);
    assert.equal(store.get().musicVolume, 42);
});

test("unchanged values do not report a change", () => {
    const store = new SettingsStore(createStorage());
    assert.equal(store.setFontSize("large"), false);
    assert.equal(store.setVolume("sound", 80), false);
    assert.equal(store.setFontSize("small"), true);
});

test("continuous volume updates are visible to a newly created store", () => {
    const storage = createStorage();
    const store = new SettingsStore(storage);
    // 模拟拖动过程中产生的连续音量，每一步都应立即被音频同步侧读到。
    for (const value of [50, 55, 60, 45, 0, 100]) {
        store.setVolume("music", value);
        assert.equal(new SettingsStore(storage).get().musicVolume, value);
    }
});

test("font scale shrinks from large to small", () => {
    const store = new SettingsStore(createStorage());
    assert.equal(store.getFontScale(), FONT_SCALES.large);
    store.setFontSize("medium");
    assert.equal(store.getFontScale(), FONT_SCALES.medium);
    store.setFontSize("small");
    assert.equal(store.getFontScale(), FONT_SCALES.small);
    assert.ok(
        FONT_SCALES.large >= FONT_SCALES.medium &&
            FONT_SCALES.medium > FONT_SCALES.small,
    );
});

test("font scales keep the 1 / 2/3 / 1/2 ratio to the largest level", () => {
    assert.equal(FONT_SCALES.large, 1);
    assert.ok(
        Math.abs(FONT_SCALES.medium - (2 / 3) * FONT_SCALES.large) < 1e-9,
    );
    assert.ok(Math.abs(FONT_SCALES.small - (1 / 2) * FONT_SCALES.large) < 1e-9);
    assert.equal(scaleFontSize(48, FONT_SCALES.large), 48);
    assert.equal(scaleFontSize(48, FONT_SCALES.medium), 32);
    assert.equal(scaleFontSize(48, FONT_SCALES.small), 24);
});
