import assert from "node:assert/strict";
import { test } from "node:test";
import {
    SCHULTE_LIMITS,
    SCHULTE_PENALTY_MS,
    SchulteGame,
} from "../assets/scripts/mini-games/schulte/schulte-game.ts";
import { buildSchulteGrid } from "../assets/scripts/mini-games/schulte/schulte-grid.ts";

function createGame(difficulty, clock) {
    return new SchulteGame({ gameId: "G03", difficulty }, () => clock.value);
}

function tapNumber(game, number) {
    const index = game.getNumbers().indexOf(number);
    return game.tap(index);
}

test("G03 difficulty tables match the design", () => {
    const expected = [
        { size: 3, timeLimitMs: 30000 },
        { size: 3, timeLimitMs: 25000 },
        { size: 4, timeLimitMs: 45000 },
        { size: 4, timeLimitMs: 40000 },
        { size: 5, timeLimitMs: 65000 },
    ];
    [1, 2, 3, 4, 5].forEach((level, index) => {
        assert.deepEqual(SCHULTE_LIMITS[level], expected[index]);
    });
});

test("grid generation is a shuffled permutation", () => {
    const grid = buildSchulteGrid(5);
    assert.equal(grid.length, 25);
    assert.deepEqual(
        [...grid].sort((a, b) => a - b),
        [
            1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19,
            20, 21, 22, 23, 24, 25,
        ],
    );
    assert.deepEqual(
        buildSchulteGrid(4, () => 0),
        buildSchulteGrid(4, () => 0),
    );
});

test("tapping numbers in order solves the round", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadGrid(buildSchulteGrid(3, () => 0.42));
    game.start();
    for (let number = 1; number <= 9; number += 1) {
        assert.equal(tapNumber(game, number), "correct");
    }
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.ok(result.score > 0);
});

test("wrong taps cost one second without failing the round", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadGrid(buildSchulteGrid(3, () => 0.42));
    game.start();
    const before = game.getRemainingMs();
    assert.equal(tapNumber(game, 2), "wrong");
    assert.equal(game.getPenaltyMs(), SCHULTE_PENALTY_MS);
    assert.equal(game.getRemainingMs(), before - SCHULTE_PENALTY_MS);
    assert.equal(game.isSolved(), false);
});

test("re-tapping a found cell counts as a wrong tap", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadGrid(buildSchulteGrid(3, () => 0.42));
    game.start();
    assert.equal(tapNumber(game, 1), "correct");
    assert.equal(tapNumber(game, 1), "wrong");
    assert.equal(game.getErrorCount(), 1);
});

test("timeout ends the round with zero score", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadGrid(buildSchulteGrid(3, () => 0.42));
    game.start();
    clock.value = 1000 + SCHULTE_LIMITS[1].timeLimitMs + 1;
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.tap(0), "ignored");
    assert.equal(game.finish().score, 0);
});

test("invalid grids are rejected", () => {
    const game = createGame(1, { value: 0 });
    assert.throws(() => game.loadGrid([1, 2, 3]));
    assert.throws(() => game.loadGrid([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]));
    assert.throws(() => game.loadGrid([1, 2, 3, 4, 5, 6, 7, 8, 8]));
});
