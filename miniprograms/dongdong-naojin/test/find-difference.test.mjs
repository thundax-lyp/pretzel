import assert from "node:assert/strict";
import { test } from "node:test";
import {
    FIND_DIFFERENCE_LIMITS,
    FindDifferenceGame,
} from "../assets/scripts/mini-games/find-difference/find-difference-game.ts";
import { registerBuiltInGames } from "../assets/scripts/mini-games/register-games.ts";
import {
    createBrainGame,
    getRegisteredGameIds,
} from "../assets/scripts/game/game-factory.ts";

const question = {
    id: "p01",
    name: "客厅",
    diffs: [
        {
            id: "d01",
            kind: "color",
            label: "a",
            center: { x: 454, y: 287 },
            hitRadius: 37,
        },
        {
            id: "d02",
            kind: "add",
            label: "b",
            center: { x: 100, y: 100 },
            hitRadius: 30,
        },
        {
            id: "d03",
            kind: "remove",
            label: "c",
            center: { x: 300, y: 200 },
            hitRadius: 25,
        },
    ],
};

function createGame(difficulty, clock) {
    const game = new FindDifferenceGame(
        { gameId: "G11", difficulty },
        () => clock.value,
    );
    game.loadQuestion(question);
    return game;
}

test("difficulty limits match the design table", () => {
    assert.deepEqual(FIND_DIFFERENCE_LIMITS[1], {
        diffCount: 3,
        timeLimitMs: 29000,
    });
    assert.deepEqual(FIND_DIFFERENCE_LIMITS[2], {
        diffCount: 3,
        timeLimitMs: 21000,
    });
    assert.deepEqual(FIND_DIFFERENCE_LIMITS[3], {
        diffCount: 4,
        timeLimitMs: 15000,
    });
    assert.deepEqual(FIND_DIFFERENCE_LIMITS[4], {
        diffCount: 5,
        timeLimitMs: 9000,
    });
    assert.deepEqual(FIND_DIFFERENCE_LIMITS[5], {
        diffCount: 5,
        timeLimitMs: 5000,
    });
});

test("time limit decreases as difficulty rises", () => {
    for (let level = 2; level <= 5; level += 1) {
        assert.ok(
            FIND_DIFFERENCE_LIMITS[level].timeLimitMs <
                FIND_DIFFERENCE_LIMITS[level - 1].timeLimitMs,
        );
    }
});

test("countdown starts from the configured limit at every level", () => {
    for (let level = 1; level <= 5; level += 1) {
        const clock = { value: 1000 };
        const game = createGame(level, clock);
        game.start();
        assert.equal(
            game.getRemainingMs(),
            FIND_DIFFERENCE_LIMITS[level].timeLimitMs,
        );
    }
});

test("tap inside hit radius finds the diff", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    assert.equal(game.tap(454, 287), true);
    assert.equal(game.tap(325, 200), true);
    assert.equal(game.correctCount, 2);
    assert.equal(game.errorCount, 0);
});

test("tap outside every radius counts as an error", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    assert.equal(game.tap(0, 400), false);
    assert.equal(game.errorCount, 1);
    assert.equal(game.totalCount, 1);
});

test("retapping a found spot is ignored", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    game.tap(454, 287);
    assert.equal(game.tap(454, 287), false);
    assert.equal(game.correctCount, 1);
    assert.equal(game.errorCount, 0);
    assert.equal(game.totalCount, 1);
});

test("solving every diff before timeout scores perfect at level 1", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    game.tap(454, 287);
    game.tap(100, 100);
    game.tap(300, 200);
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.equal(result.score, 100);
    assert.equal(result.correctCount, 3);
});

test("wrong taps reduce accuracy and stability slices", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    game.tap(454, 287);
    game.tap(100, 100);
    game.tap(300, 200);
    game.tap(0, 0);
    game.tap(500, 400);
    game.tap(600, 100);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.equal(result.score, 75);
});

test("running out of time fails the round and taps stop counting", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    clock.value = 1000 + FIND_DIFFERENCE_LIMITS[1].timeLimitMs + 1;
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.tap(454, 287), false);
    const result = game.finish();
    assert.equal(result.success, false);
    assert.equal(result.score, 0);
});

test("G11 is registered in the game factory", () => {
    registerBuiltInGames();
    assert.ok(getRegisteredGameIds().includes("G11"));
    const game = createBrainGame({ gameId: "G11", difficulty: 2 });
    assert.ok(game instanceof FindDifferenceGame);
});
