import assert from "node:assert/strict";
import { test } from "node:test";
import {
    buildColorPlateQuestions,
    buildPlateColors,
    COLOR_PLATE_LIMITS,
    colorPlateWarnMs,
    isDigitDot,
    mixPlateColor,
    PLATE_COLOR_PAIRS,
    PLATE_STYLES,
} from "../assets/scripts/mini-games/color-plate/color-plate.ts";
import { ColorPlateGame } from "../assets/scripts/mini-games/color-plate/color-plate-game.ts";
import { isTimerUrgent } from "../assets/scripts/ui/timer-display.ts";

function createGame(clock) {
    return new ColorPlateGame(
        { gameId: "G08", difficulty: 2 },
        () => clock.value,
    );
}

function plateColors() {
    return buildPlateColors(2, 0);
}

const SAMPLE = [
    { digit: 5, options: [5, 3, 8, 6] },
    { digit: 3, options: [3, 5, 9, 2] },
    { digit: 8, options: [8, 0, 6, 1] },
    { digit: 6, options: [6, 4, 9, 7] },
].map((question) => ({
    ...question,
    style: "dot",
    colors: plateColors(),
}));

function seeded(seed) {
    let value = seed;
    return () => {
        value = (value * 48271) % 2147483647;
        return value / 2147483647;
    };
}

function variantKey(question) {
    return `${question.style}|${question.colors.base}|${question.colors.target}`;
}

function channelDistance(from, to) {
    const channels = (hex) =>
        [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const left = channels(from);
    const right = channels(to);
    return left.reduce(
        (sum, value, index) => sum + Math.abs(value - right[index]),
        0,
    );
}

test("G08 difficulty tables match the design", () => {
    assert.deepEqual(COLOR_PLATE_LIMITS, {
        1: { questions: 3, perQuestionMs: 12000 },
        2: { questions: 4, perQuestionMs: 11000 },
        3: { questions: 5, perQuestionMs: 10000 },
        4: { questions: 6, perQuestionMs: 9000 },
        5: { questions: 8, perQuestionMs: 8000 },
    });
});

test("question generation keeps digits, options and plate variants valid", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        const questions = buildColorPlateQuestions(level, () => 0.37);
        assert.equal(questions.length, COLOR_PLATE_LIMITS[level].questions);
        questions.forEach((question) => {
            assert.ok(Number.isInteger(question.digit));
            assert.ok(question.digit >= 0 && question.digit <= 9);
            assert.equal(question.options.length, 4);
            assert.equal(new Set(question.options).size, 4);
            assert.ok(question.options.includes(question.digit));
            assert.ok(PLATE_STYLES.includes(question.style));
            assert.ok(question.colors.base.startsWith("#"));
            assert.ok(question.colors.target.startsWith("#"));
        });
    }
    assert.deepEqual(
        buildColorPlateQuestions(3, () => 0.37),
        buildColorPlateQuestions(3, () => 0.37),
    );
});

test("a round mixes several similar plate styles and palettes", () => {
    const random = seeded(11);
    const styles = new Set();
    const pairs = new Set();
    for (let round = 0; round < 20; round += 1) {
        const questions = buildColorPlateQuestions(5, random);
        questions.forEach((question, index) => {
            styles.add(question.style);
            pairs.add(`${question.colors.base}→${question.colors.target}`);
            if (index > 0) {
                assert.notEqual(
                    variantKey(question),
                    variantKey(questions[index - 1]),
                );
            }
        });
    }
    assert.deepEqual([...styles].sort(), [...PLATE_STYLES].sort());
    assert.equal(pairs.size, PLATE_COLOR_PAIRS.length);
});

test("target color moves closer to the base as difficulty rises", () => {
    const levels = [1, 2, 3, 4, 5].map((level) => buildPlateColors(level, 0));
    const distances = levels.map((colors) =>
        channelDistance(colors.base, colors.target),
    );
    distances.forEach((distance, index) => {
        if (index === 0) return;
        assert.ok(
            distance < distances[index - 1],
            `level ${index + 1} should be closer than level ${index}`,
        );
    });
    assert.equal(mixPlateColor("#000000", "#FFFFFF", 0), "#000000");
    assert.equal(mixPlateColor("#000000", "#FFFFFF", 1), "#FFFFFF");
    assert.equal(mixPlateColor("#000000", "#FFFFFF", 0.5), "#808080");
});

test("digit dots follow the seven-segment geometry", () => {
    assert.equal(isDigitDot(0, 0, 5, 23), true);
    assert.equal(isDigitDot(0, 150, 5, 23), true);
    assert.equal(isDigitDot(65, -75, 5, 23), true);
    assert.equal(isDigitDot(65, -75, 1, 23), true);
    assert.equal(isDigitDot(0, 0, 1, 23), false);
    assert.equal(isDigitDot(200, 200, 8, 23), false);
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
            { ...SAMPLE[0], options: [5, 5, 1, 2] },
            ...SAMPLE.slice(1),
        ]),
    );
    assert.throws(() =>
        game.loadQuestions([
            { ...SAMPLE[0], digit: 10, options: [10, 1, 2, 3] },
            ...SAMPLE.slice(1),
        ]),
    );
    assert.throws(() =>
        game.loadQuestions([
            { ...SAMPLE[0], style: "stripe" },
            ...SAMPLE.slice(1),
        ]),
    );
});

test("the warning covers the last third of every question", () => {
    const expected = [4200, 3850, 3500, 3150, 2800];
    [1, 2, 3, 4, 5].forEach((difficulty, index) => {
        const budget = COLOR_PLATE_LIMITS[difficulty].perQuestionMs;
        const warnMs = colorPlateWarnMs(budget);
        assert.equal(warnMs, expected[index]);
        assert.equal(isTimerUrgent(budget, warnMs), false);
        assert.equal(isTimerUrgent(warnMs + 1, warnMs), false);
        assert.equal(isTimerUrgent(warnMs, warnMs), true);
        assert.equal(isTimerUrgent(0, warnMs), false);
    });
    assert.equal(colorPlateWarnMs(2000), 1000);
});
