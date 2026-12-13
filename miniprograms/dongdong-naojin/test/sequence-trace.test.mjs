import assert from "node:assert/strict";
import { test } from "node:test";
import {
    SEQUENCE_TRACE_LIMITS,
    SequenceTraceGame,
} from "../assets/scripts/mini-games/sequence-trace/sequence-trace-game.ts";
import { buildSequence } from "../assets/scripts/mini-games/sequence-trace/sequence.ts";

function createGame(difficulty, clock) {
    return new SequenceTraceGame(
        { gameId: "G02", difficulty },
        () => clock.value,
    );
}

test("G02 difficulty tables match the design", () => {
    const expected = [
        { steps: 3, highlightMs: 1000 },
        { steps: 4, highlightMs: 900 },
        { steps: 5, highlightMs: 800 },
        { steps: 6, highlightMs: 700 },
        { steps: 8, highlightMs: 600 },
    ];
    [1, 2, 3, 4, 5].forEach((level, index) => {
        const limits = SEQUENCE_TRACE_LIMITS[level];
        assert.equal(limits.steps, expected[index].steps);
        assert.equal(limits.highlightMs, expected[index].highlightMs);
        assert.ok(limits.timeLimitMs > 0);
    });
});

test("sequence generation keeps unique cells inside the grid", () => {
    const sequence = buildSequence(5, 9);
    assert.equal(sequence.length, 5);
    assert.equal(new Set(sequence).size, 5);
    sequence.forEach((cell) => {
        assert.ok(Number.isInteger(cell));
        assert.ok(cell >= 0 && cell < 9);
    });
});

test("sequence generation is deterministic for an injected random source", () => {
    assert.deepEqual(
        buildSequence(5, 9, () => 0),
        buildSequence(5, 9, () => 0),
    );
});

test("forward levels accept the displayed order", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadSequence([0, 2, 4]);
    game.start();
    assert.equal(game.tap(0), "ignored");
    game.beginInput();
    assert.equal(game.tap(0), "correct");
    assert.equal(game.tap(2), "correct");
    assert.equal(game.tap(4), "correct");
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.ok(result.score > 0);
});

test("levels 4 and 5 accept every click in the order shown by the demo", () => {
    const cases = [
        { level: 4, sequence: [0, 1, 2, 3, 4, 5] },
        { level: 5, sequence: [0, 1, 2, 3, 4, 5, 6, 7] },
    ];
    cases.forEach(({ level, sequence }) => {
        const clock = { value: 1000 };
        const game = createGame(level, clock);
        game.loadSequence(sequence);
        game.start();
        game.beginInput();
        sequence.forEach((cell, index) => {
            assert.equal(
                game.tap(cell),
                "correct",
                `L${level} 第 ${index + 1} 步判定错误`,
            );
        });
        assert.equal(game.isSolved(), true);
        assert.equal(game.finish().success, true);
    });
});

test("one wrong tap ends the round with zero score", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadSequence([0, 2, 4]);
    game.start();
    game.beginInput();
    assert.equal(game.tap(2), "wrong");
    assert.equal(game.isFailed(), true);
    assert.equal(game.tap(0), "ignored");
    const result = game.finish();
    assert.equal(result.success, false);
    assert.equal(result.score, 0);
});

test("timeout fails the round and taps stop counting", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadSequence([0, 2, 4]);
    game.start();
    game.beginInput();
    clock.value = 1000 + SEQUENCE_TRACE_LIMITS[1].timeLimitMs + 1;
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.tap(0), "ignored");
    assert.equal(game.finish().score, 0);
});

test("pause freezes input and the demo gate, resume restores both", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadSequence([0, 2, 4]);
    game.start();
    assert.equal(game.isRunning(), true);
    game.pause();
    assert.equal(game.isRunning(), false);
    assert.equal(game.tap(0), "ignored");
    game.beginInput();
    game.resume();
    assert.equal(game.isRunning(), true);
    assert.equal(game.tap(0), "correct");
});

test("invalid sequences are rejected", () => {
    const game = createGame(1, { value: 0 });
    assert.throws(() => game.loadSequence([0, 1]));
    assert.throws(() => game.loadSequence([0, 1, 9]));
    assert.throws(() => game.loadSequence([0, 1, 1.5]));
});
