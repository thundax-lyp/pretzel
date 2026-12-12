import assert from "node:assert/strict";
import { test } from "node:test";
import {
    formatTimerSeconds,
    isTimerUrgent,
} from "../assets/scripts/ui/timer-display.ts";

test("countdown text shows the full budget when the round starts", () => {
    assert.equal(formatTimerSeconds(120000), "120 秒");
    assert.equal(formatTimerSeconds(110000), "110 秒");
    assert.equal(formatTimerSeconds(70000), "70 秒");
});

test("countdown text ticks down once per second without skipping", () => {
    assert.equal(formatTimerSeconds(119999), "120 秒");
    assert.equal(formatTimerSeconds(119000), "119 秒");
    assert.equal(formatTimerSeconds(1001), "2 秒");
    assert.equal(formatTimerSeconds(1000), "1 秒");
    assert.equal(formatTimerSeconds(999), "1 秒");
});

test("countdown text stays at zero after the round ends", () => {
    assert.equal(formatTimerSeconds(1), "1 秒");
    assert.equal(formatTimerSeconds(0), "0 秒");
    assert.equal(formatTimerSeconds(-500), "0 秒");
});

test("the warning covers exactly the last ten seconds", () => {
    assert.equal(isTimerUrgent(10001, 10000), false);
    assert.equal(isTimerUrgent(10000, 10000), true);
    assert.equal(isTimerUrgent(9999, 10000), true);
    assert.equal(isTimerUrgent(1, 10000), true);
    assert.equal(isTimerUrgent(0, 10000), false);
    assert.equal(isTimerUrgent(60000, 10000), false);
});

test("games without a warn window never switch to the warning style", () => {
    assert.equal(isTimerUrgent(5000, 0), false);
    assert.equal(isTimerUrgent(0, 0), false);
});
