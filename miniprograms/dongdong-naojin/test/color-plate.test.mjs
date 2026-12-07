import assert from "node:assert/strict";
import { test } from "node:test";
import {
    buildColorPlateQuestions,
    COLOR_PLATE_LIMITS,
    isDigitDot,
    PLATE_PALETTES,
} from "../assets/scripts/mini-games/color-plate/color-plate.ts";
import { ColorPlateGame } from "../assets/scripts/mini-games/color-plate/color-plate-game.ts";

function createGame(clock) {
    return new ColorPlateGame(
        { gameId: "G08", difficulty: 2 },
        () => clock.value,
    );
}

const SAMPLE = [
    { digit: 5, options: [5, 3, 8, 6] },
    { digit: 3, options: [3, 5, 9, 2] },
    { digit: 8, options: [8, 0, 6, 1] },
    { digit: 6, options: [6, 4, 9, 7] },
];

test("G08 difficulty tables match the design", () => {
    assert.deepEqual(COLOR_PLATE_LIMITS, {
        1: { questions: 3, perQuestionMs: 12000 },
        2: { questions: 4, perQuestionMs: 11000 },
        3: { questions: 5, perQuestionMs: 10000 },
        4: { questions: 6, perQuestionMs: 9000 },
        5: { questions: 8, perQuestionMs: 8000 },
    });
});

test("question generation keeps digits and options valid", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        const questions = buildColorPlateQuestions(level, () => 0.37);
        assert.equal(questions.length, COLOR_PLATE_LIMITS[level].questions);
        questions.forEach((question) => {
            assert.ok(Number.isInteger(question.digit));
            assert.ok(question.digit >= 0 && question.digit <= 9);
            assert.equal(question.options.length, 4);
            assert.equal(new Set(question.options).size, 4);
            assert.ok(question.options.includes(question.digit));
        });
    }
    assert.deepEqual(
        buildColorPlateQuestions(3, () => 0.37),
        buildColorPlateQuestions(3, () => 0.37),
    );
});

test("digit dots follow the seven-segment geometry", () => {
    assert.equal(isDigitDot(0, 0, 5, 23), true);
    assert.equal(isDigitDot(0, 150, 5, 23), true);
    assert.equal(isDigitDot(65, -75, 5, 23), true);
    assert.equal(isDigitDot(65, -75, 1, 23), true);
    assert.equal(isDigitDot(0, 0, 1, 23), false);
    assert.equal(isDigitDot(200, 200, 8, 23), false);
});

test("palettes get closer in hue as difficulty rises", () => {
    assert.equal(PLATE_PALETTES[1].base, "#C9784A");
    assert.equal(PLATE_PALETTES[1].target, "#7C9B6B");
    assert.equal(PLATE_PALETTES[5].target, "#B98B66");
});

test("solving every plate completes the round", () => {
    const clock = { value: 1000 };
    const game = createGame(clock);
    game.loadQuestions(SAMPLE);
    game.start();
    SAMPLE.forEach((question) => {
        clock.value += 800;
        assert.equal(
            game.tapOption(question.options.indexOf(question.digit)),
            "correct",
        );
    });
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.ok(result.score > 0);
});

test("a wrong option ends the round with zero score", () => {
    const clock = { value: 1000 };
    const game = createGame(clock);
    game.loadQuestions(SAMPLE);
    game.start();
    const wrongIndex = SAMPLE[0].options.findIndex(
        (digit) => digit !== SAMPLE[0].digit,
    );
    assert.equal(game.tapOption(wrongIndex), "wrong");
    assert.equal(game.isFailed(), true);
    assert.equal(game.tapOption(0), "ignored");
    assert.equal(game.finish().score, 0);
});

test("each plate has its own countdown", () => {
    const clock = { value: 1000 };
    const game = createGame(clock);
    game.loadQuestions(SAMPLE);
    game.start();
    clock.value = 1000 + COLOR_PLATE_LIMITS[2].perQuestionMs + 1;
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.tapOption(0), "ignored");
    assert.equal(game.finish().score, 0);
});

test("invalid payloads are rejected", () => {
    const game = createGame({ value: 0 });
    assert.throws(() => game.loadQuestions([SAMPLE[0]]));
    assert.throws(() =>
        game.loadQuestions([
            { digit: 5, options: [5, 5, 1, 2] },
            ...SAMPLE.slice(1),
        ]),
    );
    assert.throws(() =>
        game.loadQuestions([
            { digit: 10, options: [10, 1, 2, 3] },
            ...SAMPLE.slice(1),
        ]),
    );
});
