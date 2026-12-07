import assert from "node:assert/strict";
import { test } from "node:test";
import { StroopGame } from "../assets/scripts/mini-games/stroop/stroop-game.ts";
import {
    buildStroopQuestions,
    isStroopTruthful,
    STROOP_LIMITS,
} from "../assets/scripts/mini-games/stroop/stroop-questions.ts";

function createGame(difficulty, clock) {
    return new StroopGame({ gameId: "G04", difficulty }, () => clock.value);
}

test("G04 difficulty tables match the design", () => {
    const expected = [
        { colors: 2, questions: 4, perQuestionMs: 8000 },
        { colors: 3, questions: 5, perQuestionMs: 7000 },
        { colors: 4, questions: 6, perQuestionMs: 6000 },
        { colors: 5, questions: 7, perQuestionMs: 5000 },
        { colors: 5, questions: 8, perQuestionMs: 4000 },
    ];
    [1, 2, 3, 4, 5].forEach((level, index) => {
        assert.deepEqual(STROOP_LIMITS[level], expected[index]);
    });
});

test("question generation stays inside the palette", () => {
    const limits = STROOP_LIMITS[5];
    const questions = buildStroopQuestions(limits, () => 0.37);
    assert.equal(questions.length, limits.questions);
    questions.forEach((question) => {
        [question.word, question.display, question.ask].forEach((value) => {
            assert.ok(Number.isInteger(value));
            assert.ok(value >= 0 && value < limits.colors);
        });
        assert.equal(
            isStroopTruthful(question),
            question.ask === question.display,
        );
    });
    assert.deepEqual(
        buildStroopQuestions(limits, () => 0.37),
        buildStroopQuestions(limits, () => 0.37),
    );
});

test("answering every question truthfully solves the round", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadQuestions(buildStroopQuestions(STROOP_LIMITS[1], () => 0.2));
    game.start();
    for (let index = 0; index < STROOP_LIMITS[1].questions; index += 1) {
        const question = game.getQuestion();
        clock.value += 500;
        assert.equal(game.answer(isStroopTruthful(question)), "correct");
    }
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.ok(result.score > 0);
});

test("a wrong answer ends the round with zero score", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadQuestions(buildStroopQuestions(STROOP_LIMITS[1], () => 0.2));
    game.start();
    const question = game.getQuestion();
    assert.equal(game.answer(!isStroopTruthful(question)), "wrong");
    assert.equal(game.isFailed(), true);
    assert.equal(game.answer(true), "ignored");
    assert.equal(game.finish().score, 0);
});

test("each question has its own countdown", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadQuestions(buildStroopQuestions(STROOP_LIMITS[1], () => 0.2));
    game.start();
    const limit = STROOP_LIMITS[1].perQuestionMs;
    clock.value = 1000 + limit - 100;
    assert.ok(game.getRemainingMs() > 0);
    game.answer(isStroopTruthful(game.getQuestion()));
    assert.equal(game.getRemainingMs(), limit);
    clock.value += limit + 1;
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.answer(true), "ignored");
    assert.equal(game.finish().score, 0);
});

test("answers are ignored before the round starts", () => {
    const game = createGame(1, { value: 0 });
    game.loadQuestions(buildStroopQuestions(STROOP_LIMITS[1], () => 0.2));
    assert.equal(game.answer(true), "ignored");
});

test("invalid question payloads are rejected", () => {
    const game = createGame(1, { value: 0 });
    assert.throws(() => game.loadQuestions([]));
    const bad = buildStroopQuestions(STROOP_LIMITS[1], () => 0.2);
    bad[0] = { word: 3, display: 0, ask: 0 };
    assert.throws(() => game.loadQuestions(bad));
});
