import assert from "node:assert/strict";
import { test } from "node:test";
import {
    FLIP_BACK_DELAY_MS,
    MEMORY_FLIP_LAYOUTS,
    MemoryFlipGame,
} from "../assets/scripts/mini-games/memory-flip/memory-flip-game.ts";
import { registerBuiltInGames } from "../assets/scripts/mini-games/register-games.ts";
import {
    createBrainGame,
    getRegisteredGameIds,
} from "../assets/scripts/game/game-factory.ts";

const DECK = ["apple", "apple", "teapot", "teapot"];

function createGame(difficulty, clock) {
    const game = new MemoryFlipGame(
        { gameId: "G01", difficulty },
        () => clock.value,
    );
    game.loadDeck(DECK);
    return game;
}

test("layouts and flip-back delay match the design table", () => {
    assert.deepEqual(MEMORY_FLIP_LAYOUTS[1], {
        rows: 2,
        cols: 2,
        timeLimitMs: 40000,
    });
    assert.deepEqual(MEMORY_FLIP_LAYOUTS[3], {
        rows: 3,
        cols: 4,
        timeLimitMs: 60000,
    });
    assert.deepEqual(MEMORY_FLIP_LAYOUTS[5], {
        rows: 4,
        cols: 5,
        timeLimitMs: 90000,
    });
    assert.equal(FLIP_BACK_DELAY_MS, 1200);
});

test("matching a pair counts one correct attempt", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    assert.equal(game.flip(0), "flipped");
    assert.equal(game.flip(1), "matched");
    assert.equal(game.correctCount, 1);
    assert.equal(game.totalCount, 1);
    assert.equal(game.errorCount, 0);
    assert.equal(game.getMatchedPairCount(), 1);
});

test("mismatch waits for conceal before the next flip", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    game.flip(0);
    assert.equal(game.flip(2), "mismatch");
    assert.equal(game.errorCount, 1);
    assert.equal(game.flip(1), "ignored");
    assert.equal(game.conceal(), true);
    assert.equal(game.flip(1), "flipped");
});

test("invalid flips are ignored without counting", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    assert.equal(game.flip(9), "ignored");
    assert.equal(game.flip(0), "flipped");
    assert.equal(game.flip(0), "ignored");
    assert.equal(game.totalCount, 0);
});

test("perfect solve at level 1 scores 100", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    game.flip(0);
    game.flip(1);
    game.flip(2);
    game.flip(3);
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.equal(result.score, 100);
});

test("one wrong attempt lowers accuracy and stability slices", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    game.flip(0);
    game.flip(2);
    game.conceal();
    game.flip(0);
    game.flip(1);
    game.flip(2);
    game.flip(3);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.equal(result.score, 85);
});

test("running out of time fails the round and flips stop counting", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    clock.value = 1000 + 40001;
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.flip(0), "ignored");
    const result = game.finish();
    assert.equal(result.success, false);
    assert.equal(result.score, 0);
});

test("G01 is registered in the game factory", () => {
    registerBuiltInGames();
    assert.ok(getRegisteredGameIds().includes("G01"));
    const game = createBrainGame({ gameId: "G01", difficulty: 2 });
    assert.ok(game instanceof MemoryFlipGame);
});
