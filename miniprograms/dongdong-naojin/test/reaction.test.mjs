import assert from "node:assert/strict";
import { test } from "node:test";
import {
    REACTION_ROUNDS,
    REACTION_THRESHOLDS,
    REACTION_TIME_LIMIT_MS,
    ReactionGame,
} from "../assets/scripts/mini-games/reaction/reaction-game.ts";

function createGame(difficulty, clock) {
    return new ReactionGame({ gameId: "G05", difficulty }, () => clock.value);
}

test("G05 reaction thresholds match the design", () => {
    assert.deepEqual(REACTION_THRESHOLDS, {
        1: 1200,
        2: 1000,
        3: 850,
        4: 750,
        5: 600,
    });
    assert.equal(REACTION_ROUNDS, 3);
});

test("three recorded rounds finish the game with an average", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    assert.equal(game.recordReaction(800), "round");
    assert.equal(game.recordReaction(1000), "round");
    assert.equal(game.recordReaction(1200), "done");
    assert.equal(game.isSolved(), true);
    assert.equal(game.getAverageMs(), 1000);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.ok(result.score > 0);
});

test("average slower than the threshold fails the round", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    game.recordReaction(1300);
    game.recordReaction(1300);
    game.recordReaction(1300);
    assert.equal(game.finish().success, false);
});

test("early taps retry the round without counting", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    game.earlyTap();
    game.earlyTap();
    assert.equal(game.getRetries(), 2);
    assert.equal(game.getReactions().length, 0);
    assert.equal(game.getRoundIndex(), 1);
    assert.equal(game.finish().success, false);
});

test("round index advances with recorded rounds", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    assert.equal(game.getRoundIndex(), 1);
    game.recordReaction(500);
    assert.equal(game.getRoundIndex(), 2);
    game.recordReaction(500);
    assert.equal(game.getRoundIndex(), 3);
});

test("records are ignored before start and after timeout", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    assert.equal(game.recordReaction(500), "ignored");
    game.start();
    clock.value = 1000 + REACTION_TIME_LIMIT_MS + 1;
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.recordReaction(500), "ignored");
    assert.equal(game.finish().score, 0);
});

test("only level 5 adds fake moves", () => {
    const clock = { value: 0 };
    [1, 2, 3, 4].forEach((level) => {
        const game = createGame(level, clock);
        assert.equal(game.hasFakeMove(), false);
    });
    assert.equal(createGame(5, clock).hasFakeMove(), true);
});
