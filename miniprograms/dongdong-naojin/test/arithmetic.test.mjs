import assert from "node:assert/strict";
import { test } from "node:test";
import {
    ARITHMETIC_LIMITS,
    ARITHMETIC_TIME_LIMITS,
    ARITHMETIC_TIME_WARN_MS,
    ARITHMETIC_WRONG_PENALTY_MS,
    buildArithmeticQuestions,
} from "../assets/scripts/mini-games/arithmetic/arithmetic.ts";
import { ArithmeticGame } from "../assets/scripts/mini-games/arithmetic/arithmetic-game.ts";

function evaluate(text) {
    const tokens = text.split(" ");
    for (let index = 1; index < tokens.length; index += 2) {
        if (tokens[index] === "×" || tokens[index] === "÷") {
            const left = Number(tokens[index - 1]);
            const right = Number(tokens[index + 1]);
            const value = tokens[index] === "×" ? left * right : left / right;
            tokens.splice(index - 1, 3, String(value));
            index -= 2;
        }
    }
    let result = Number(tokens[0]);
    for (let index = 1; index < tokens.length; index += 2) {
        const value = Number(tokens[index + 1]);
        result = tokens[index] === "+" ? result + value : result - value;
    }
    return result;
}

function createGame(difficulty, clock) {
    return new ArithmeticGame({ gameId: "G07", difficulty }, () => clock.value);
}

test("G07 question counts match the design", () => {
    assert.deepEqual(ARITHMETIC_LIMITS, { 1: 5, 2: 6, 3: 7, 4: 8, 5: 9 });
    for (const level of [1, 2, 3, 4, 5]) {
        const list = buildArithmeticQuestions(level, () => 0.37);
        assert.equal(list.length, ARITHMETIC_LIMITS[level]);
    }
});

test("generated questions keep valid answers and options", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        buildArithmeticQuestions(level, () => 0.37).forEach((question) => {
            assert.equal(evaluate(question.text), question.answer);
            assert.ok(Number.isInteger(question.answer));
            assert.ok(question.answer >= 0);
            assert.equal(question.options.length, 4);
            assert.equal(new Set(question.options).size, 4);
            assert.ok(question.options.includes(question.answer));
        });
    }
});

test("difficulty shapes the expression complexity", () => {
    buildArithmeticQuestions(1, () => 0.2).forEach((question) => {
        const [left, op, right] = question.text.split(" ");
        assert.ok(["+", "-"].includes(op));
        assert.ok(Number(left) <= 20 && Number(right) <= 20);
        assert.ok(question.answer >= 0 && question.answer <= 20);
    });

    buildArithmeticQuestions(3, () => 0.2).forEach((question) => {
        const [left, , right] = question.text.split(" ");
        assert.ok(Number(left) >= 10 && Number(right) >= 10);
    });

    buildArithmeticQuestions(4, () => 0.2).forEach((question) => {
        const [, op] = question.text.split(" ");
        assert.ok(op === "×" || op === "÷");
        buildArithmeticQuestions(4, () => 0.2).forEach((item) => {
            if (item.text.includes("÷")) {
                const [left, , right] = item.text.split(" ");
                assert.equal(Number(left) % Number(right), 0);
            }
        });
    });

    buildArithmeticQuestions(5, () => 0.2).forEach((question) => {
        assert.equal(question.text.split(" ").length, 5);
    });
});

test("answering every question correctly finishes the round", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const questions = buildArithmeticQuestions(1, () => 0.3);
    game.loadQuestions(questions);
    game.start();
    for (let index = 0; index < questions.length; index += 1) {
        const current = game.getQuestion();
        clock.value += 500;
        assert.equal(
            game.tapOption(current.options.indexOf(current.answer)),
            "correct",
        );
    }
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.ok(result.score > 0);
});

test("wrong answers cost two seconds and move to the next question", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const questions = buildArithmeticQuestions(1, () => 0.3);
    game.loadQuestions(questions);
    game.start();
    const before = game.getRemainingMs();
    const current = game.getQuestion();
    const wrongIndex = current.options.findIndex(
        (option) => option !== current.answer,
    );
    assert.equal(game.tapOption(wrongIndex), "wrong");
    assert.equal(game.getRemainingMs(), before - ARITHMETIC_WRONG_PENALTY_MS);
    assert.equal(game.getAnsweredCount(), 1);
    assert.equal(game.getCorrectCount(), 0);
    assert.notEqual(game.getQuestion(), current);
});

test("finishing every question wrong still fails the round", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const questions = buildArithmeticQuestions(1, () => 0.3);
    game.loadQuestions(questions);
    game.start();
    questions.forEach(() => {
        const current = game.getQuestion();
        const wrongIndex = current.options.findIndex(
            (option) => option !== current.answer,
        );
        game.tapOption(wrongIndex);
    });
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, false);
    assert.equal(result.score, 0);
});

test("each difficulty starts the countdown with its own budget", () => {
    assert.deepEqual(
        [1, 2, 3, 4, 5].map((level) => ARITHMETIC_TIME_LIMITS[level]),
        [120000, 110000, 100000, 90000, 70000],
    );
    assert.equal(ARITHMETIC_TIME_WARN_MS, 10000);
    for (const difficulty of [1, 2, 3, 4, 5]) {
        const clock = { value: 2000 };
        const game = createGame(difficulty, clock);
        game.loadQuestions(buildArithmeticQuestions(difficulty, () => 0.3));
        game.start();
        const limit = ARITHMETIC_TIME_LIMITS[difficulty];
        assert.equal(game.getTimeLimitMs(), limit);
        assert.equal(game.getRemainingMs(), limit);
        clock.value += 1500;
        assert.equal(game.getRemainingMs(), limit - 1500);
    }
});

test("finishing every question stops the countdown", () => {
    const clock = { value: 0 };
    const game = createGame(2, clock);
    const questions = buildArithmeticQuestions(2, () => 0.3);
    game.loadQuestions(questions);
    game.start();
    for (const question of questions) {
        clock.value += 2000;
        game.tapOption(question.options.indexOf(question.answer));
    }
    assert.equal(game.isSolved(), true);
    const frozen = game.getRemainingMs();
    assert.equal(frozen, ARITHMETIC_TIME_LIMITS[2] - 2000 * questions.length);
    clock.value += 60000;
    assert.equal(game.getRemainingMs(), frozen);
    assert.equal(game.isTimeout(), false);
    assert.equal(game.finish().success, true);
});

test("the countdown keeps a two-second penalty per wrong answer", () => {
    const clock = { value: 0 };
    const game = createGame(1, clock);
    game.loadQuestions(buildArithmeticQuestions(1, () => 0.3));
    game.start();
    clock.value += 3000;
    const current = game.getQuestion();
    const wrong = current.options.findIndex(
        (option) => option !== current.answer,
    );
    game.tapOption(wrong);
    assert.equal(
        game.getRemainingMs(),
        ARITHMETIC_TIME_LIMITS[1] - 3000 - ARITHMETIC_WRONG_PENALTY_MS,
    );
});

test("timeout ends the round and taps stop counting", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadQuestions(buildArithmeticQuestions(1, () => 0.3));
    game.start();
    clock.value += ARITHMETIC_TIME_LIMITS[1] - 1;
    assert.equal(game.getRemainingMs(), 1);
    assert.equal(game.isTimeout(), false);
    clock.value += 1;
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.isTimeout(), true);
    assert.equal(game.tapOption(0), "ignored");
    assert.equal(game.finish().score, 0);
});

test("invalid payloads are rejected", () => {
    const game = createGame(1, { value: 0 });
    assert.throws(() => game.loadQuestions([]));
    const bad = buildArithmeticQuestions(1, () => 0.3);
    bad[0] = { ...bad[0], options: [1, 1, 2, 3] };
    assert.throws(() => game.loadQuestions(bad));
});
