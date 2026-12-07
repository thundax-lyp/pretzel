import assert from "node:assert/strict";
import { test } from "node:test";
import { DifficultyManager } from "../assets/scripts/game/difficulty-manager.ts";
import { DIFFICULTY_MULTIPLIERS } from "../assets/scripts/data/game-config.ts";

test("roll returns levels within 1 to 5", () => {
    for (let i = 0; i < 1000; i += 1) {
        const level = DifficultyManager.roll();
        assert.ok(level >= 1 && level <= 5, `level ${level}`);
    }
});

test("roll distributes levels evenly", () => {
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const total = 10000;
    for (let i = 0; i < total; i += 1) {
        counts[DifficultyManager.roll()] += 1;
    }
    for (const level of [1, 2, 3, 4, 5]) {
        assert.ok(
            counts[level] > 1600 && counts[level] < 2400,
            `level ${level} count ${counts[level]}`,
        );
    }
});

test("multiplier table matches design", () => {
    assert.deepEqual(DIFFICULTY_MULTIPLIERS, {
        1: 1.0,
        2: 1.1,
        3: 1.2,
        4: 1.3,
        5: 1.5,
    });
    for (const level of [1, 2, 3, 4, 5]) {
        assert.equal(
            DifficultyManager.getMultiplier(level),
            DIFFICULTY_MULTIPLIERS[level],
        );
    }
});

test("max score is 100 times multiplier rounded", () => {
    assert.equal(DifficultyManager.getMaxScore(1), 100);
    assert.equal(DifficultyManager.getMaxScore(2), 110);
    assert.equal(DifficultyManager.getMaxScore(3), 120);
    assert.equal(DifficultyManager.getMaxScore(4), 130);
    assert.equal(DifficultyManager.getMaxScore(5), 150);
});
