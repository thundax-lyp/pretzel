import assert from "node:assert/strict";
import { test } from "node:test";
import {
    REACTION_ROUNDS,
    REACTION_THRESHOLDS,
    REACTION_TIME_LIMIT_MS,
    REACTION_TIME_PENALTY_MS,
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

test("non-green tap penalty deducts ten seconds and stacks", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    assert.equal(REACTION_TIME_PENALTY_MS, 10000);
    assert.equal(
        game.applyTimePenalty(),
        REACTION_TIME_LIMIT_MS - REACTION_TIME_PENALTY_MS,
    );
    clock.value = 2000;
    assert.equal(
        game.getRemainingMs(),
        REACTION_TIME_LIMIT_MS - 1000 - REACTION_TIME_PENALTY_MS,
    );
    assert.equal(
        game.applyTimePenalty(),
        REACTION_TIME_LIMIT_MS - 1000 - REACTION_TIME_PENALTY_MS * 2,
    );
});

test("penalty reaching zero ends the game immediately", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    for (let index = 0; index < 5; index += 1) {
        game.applyTimePenalty();
    }
    assert.equal(game.getRemainingMs(), 10000);
    assert.equal(game.isTimeout(), false);
    assert.equal(game.applyTimePenalty(), 0);
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.isTimeout(), true);
    assert.equal(game.applyTimePenalty(), null);
    const result = game.finish();
    assert.equal(result.success, false);
    assert.equal(result.score, 0);
});

test("penalty is ignored before start and after solving", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    assert.equal(game.applyTimePenalty(), null);
    game.start();
    game.recordReaction(500);
    game.recordReaction(500);
    game.recordReaction(500);
    assert.equal(game.isSolved(), true);
    assert.equal(game.applyTimePenalty(), null);
    assert.equal(game.getRemainingMs(), REACTION_TIME_LIMIT_MS);
});

test("green signal reaction still records after a penalty", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.start();
    game.applyTimePenalty();
    assert.equal(game.recordReaction(700), "round");
    assert.deepEqual(game.getReactions(), [700]);
    assert.equal(game.getRoundIndex(), 2);
    assert.equal(
        game.getRemainingMs(),
        REACTION_TIME_LIMIT_MS - REACTION_TIME_PENALTY_MS,
    );
});
