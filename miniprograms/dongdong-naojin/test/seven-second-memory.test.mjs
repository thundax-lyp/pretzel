import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { SEVEN_SECOND_MEMORY_BANKS } from "../assets/scripts/mini-games/seven-second-memory/question-bank.ts";
import {
    buildSevenSecondMemoryRound,
    SEVEN_SECOND_MEMORY_BUNDLE,
    SEVEN_SECOND_MEMORY_COUNTDOWN_MS,
    SEVEN_SECOND_MEMORY_FEEDBACK_MS,
    SEVEN_SECOND_MEMORY_LIMITS,
    SEVEN_SECOND_MEMORY_PREVIEW_MS,
} from "../assets/scripts/mini-games/seven-second-memory/round.ts";
import { SevenSecondMemoryGame } from "../assets/scripts/mini-games/seven-second-memory/seven-second-memory-game.ts";
import { registerBuiltInGames } from "../assets/scripts/mini-games/register-games.ts";
import {
    createBrainGame,
    getRegisteredGameIds,
} from "../assets/scripts/game/game-factory.ts";

const ROUND_LIMITS = [1, 2, 3, 4, 5].map(
    (difficulty) => SEVEN_SECOND_MEMORY_LIMITS[difficulty].timeLimitMs,
);

function createGame(clock, difficulty = 1) {
    const game = new SevenSecondMemoryGame(
        { gameId: "G13", difficulty },
        () => clock.value,
    );
    game.loadRound(buildSevenSecondMemoryRound(() => 0.31));
    return game;
}

function enterFirstQuestion(game, clock) {
    game.start();
    clock.value +=
        SEVEN_SECOND_MEMORY_COUNTDOWN_MS + SEVEN_SECOND_MEMORY_PREVIEW_MS;
    game.update();
    assert.equal(game.getPhase(), "question");
}

function finishFeedback(game, clock) {
    clock.value += SEVEN_SECOND_MEMORY_FEEDBACK_MS;
    game.update();
}

function customBank() {
    return {
        imageId: "custom-image",
        resource: "custom-image",
        questions: [1, 2, 3, 4, 5].map((level) => ({
            id: `CUSTOM-${level}`,
            level,
            prompt: `自定义第 ${level} 题`,
            answer: `答案 ${level}`,
            options: [`答案 ${level}`, "甲", "乙", "丙"],
        })),
    };
}

test("built-in banks contain 30 unique questions per image and six per level", () => {
    assert.equal(SEVEN_SECOND_MEMORY_BANKS.length, 10);
    const ids = [];
    for (const bank of SEVEN_SECOND_MEMORY_BANKS) {
        assert.equal(bank.questions.length, 30);
        assert.ok(
            existsSync(
                new URL(
                    `../assets/${SEVEN_SECOND_MEMORY_BUNDLE}/${bank.resource}.jpg`,
                    import.meta.url,
                ),
            ),
        );
        for (const level of [1, 2, 3, 4, 5]) {
            assert.equal(
                bank.questions.filter((question) => question.level === level)
                    .length,
                6,
            );
        }
        for (const question of bank.questions) {
            ids.push(question.id);
            assert.equal(question.options.length, 4);
            assert.equal(new Set(question.options).size, 4);
            assert.ok(question.options.includes(question.answer));
        }
    }
    assert.equal(new Set(ids).size, 300);
});

test("round generation draws one question per level and shuffles options", () => {
    const first = buildSevenSecondMemoryRound(() => 0.27);
    const second = buildSevenSecondMemoryRound(() => 0.27);
    assert.deepEqual(first, second);
    assert.deepEqual(
        first.questions.map((question) => question.level),
        [1, 2, 3, 4, 5],
    );
    assert.equal(
        new Set(first.questions.map((question) => question.id)).size,
        5,
    );
    first.questions.forEach((question) => {
        assert.equal(question.options.length, 4);
        assert.equal(new Set(question.options).size, 4);
        assert.ok(question.options.includes(question.answer));
    });

    let seed = 17;
    const random = () => {
        seed = (seed * 48271) % 2147483647;
        return seed / 2147483647;
    };
    const answerPositions = new Set();
    for (let index = 0; index < 30; index += 1) {
        const round = buildSevenSecondMemoryRound(random);
        round.questions.forEach((question) => {
            answerPositions.add(question.options.indexOf(question.answer));
        });
    }
    assert.deepEqual([...answerPositions].sort(), [0, 1, 2, 3]);
});

test("a new image bank works without changing round generation", () => {
    const round = buildSevenSecondMemoryRound(() => 0, [customBank()]);
    assert.equal(round.imageId, "custom-image");
    assert.equal(round.resource, "custom-image");
    assert.deepEqual(
        round.questions.map((question) => question.id),
        [1, 2, 3, 4, 5].map((level) => `CUSTOM-${level}`),
    );
});

test("every difficulty keeps five questions and its own total answer time", () => {
    assert.deepEqual(ROUND_LIMITS, [120000, 110000, 100000, 90000, 70000]);
    for (const difficulty of [1, 2, 3, 4, 5]) {
        const limit = ROUND_LIMITS[difficulty - 1];
        assert.equal(SEVEN_SECOND_MEMORY_LIMITS[difficulty].questions, 5);
        const clock = { value: 0 };
        const game = createGame(clock, difficulty);
        enterFirstQuestion(game, clock);
        assert.equal(game.getPhaseLimitMs(), limit);
        assert.equal(game.getRemainingMs(), limit);
        clock.value += 1000;
        assert.equal(game.getRemainingMs(), limit - 1000);
        clock.value += 9000;
        assert.equal(game.getRemainingMs(), limit - 10000);
    }
});

test("countdown keeps three seconds and preview keeps ten seconds exactly", () => {
    const clock = { value: 1000 };
    const game = createGame(clock);
    game.start();
    assert.equal(game.getPhase(), "countdown");
    assert.equal(game.getRemainingMs(), 3000);
    assert.equal(game.answer("任意答案"), "ignored");

    clock.value += 2999;
    game.update();
    assert.equal(game.getPhase(), "countdown");
    assert.equal(game.getRemainingMs(), 1);
    clock.value += 1;
    game.update();
    assert.equal(game.getPhase(), "preview");
    assert.equal(game.getRemainingMs(), 10000);

    clock.value += 9999;
    game.update();
    assert.equal(game.getPhase(), "preview");
    assert.equal(game.getRemainingMs(), 1);
    clock.value += 1;
    game.update();
    assert.equal(game.getPhase(), "question");
    assert.equal(game.getQuestionIndex(), 0);
    assert.equal(game.getRemainingMs(), ROUND_LIMITS[0]);
});

test("five correct answers receive full score while the round clock keeps running", () => {
    const clock = { value: 5000 };
    const game = createGame(clock, 3);
    const limit = ROUND_LIMITS[2];
    enterFirstQuestion(game, clock);
    let spent = 0;
    for (let index = 0; index < 5; index += 1) {
        assert.equal(game.getPhase(), "question");
        assert.equal(game.getQuestionIndex(), index);
        assert.equal(game.getRemainingMs(), limit - spent);

        clock.value += 1000;
        spent += 1000;
        assert.equal(game.answer(game.getQuestion().answer), "correct");
        assert.equal(game.getPhase(), "feedback");
        assert.equal(game.getQuestionResult(), "correct");
        assert.equal(game.getRemainingMs(), limit - spent);
        assert.equal(game.answer(game.getQuestion().answer), "ignored");

        clock.value += SEVEN_SECOND_MEMORY_FEEDBACK_MS;
        spent += SEVEN_SECOND_MEMORY_FEEDBACK_MS;
        game.update();
    }
    assert.equal(game.getPhase(), "complete");
    assert.equal(game.getRemainingMs(), 0);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.equal(result.score, 120);
    assert.equal(result.correctCount, 5);
    assert.equal(result.totalCount, 5);
    assert.equal(result.errorCount, 0);
    assert.equal(
        result.duration,
        SEVEN_SECOND_MEMORY_COUNTDOWN_MS +
            SEVEN_SECOND_MEMORY_PREVIEW_MS +
            spent,
    );
});

test("a wrong answer fails only the current question and later questions continue", () => {
    const clock = { value: 0 };
    const game = createGame(clock);
    enterFirstQuestion(game, clock);
    const first = game.getQuestion();
    const wrong = first.options.find((option) => option !== first.answer);
    assert.equal(game.answer(wrong), "wrong");
    assert.equal(game.getQuestionResult(), "wrong");
    finishFeedback(game, clock);
    assert.equal(game.getQuestionIndex(), 1);
    assert.equal(game.getPhase(), "question");
    assert.equal(
        game.getRemainingMs(),
        ROUND_LIMITS[0] - SEVEN_SECOND_MEMORY_FEEDBACK_MS,
    );
    for (let index = 1; index < 5; index += 1) {
        assert.equal(game.answer(game.getQuestion().answer), "correct");
        finishFeedback(game, clock);
    }
    const result = game.finish();
    assert.equal(result.success, false);
    assert.equal(result.score, 0);
    assert.equal(result.correctCount, 4);
    assert.equal(result.totalCount, 5);
    assert.equal(result.errorCount, 1);
});

test("a final answer submitted inside the budget still counts after the clock expires", () => {
    const clock = { value: 0 };
    const game = createGame(clock, 5);
    enterFirstQuestion(game, clock);
    for (let index = 0; index < 4; index += 1) {
        assert.equal(game.answer(game.getQuestion().answer), "correct");
        finishFeedback(game, clock);
    }
    const remaining = game.getRemainingMs();
    assert.ok(remaining > 100);
    clock.value += remaining - 100;
    assert.equal(game.answer(game.getQuestion().answer), "correct");
    finishFeedback(game, clock);
    assert.equal(game.getPhase(), "complete");
    const result = game.finish();
    assert.equal(result.success, true);
    assert.equal(result.score, 150);
});

test("spending the total answer time ends the round and records one timeout", () => {
    const clock = { value: 0 };
    const game = createGame(clock, 4);
    const limit = ROUND_LIMITS[3];
    enterFirstQuestion(game, clock);
    clock.value += 30000;
    game.update();
    assert.equal(game.getPhase(), "question");
    assert.equal(game.getQuestionResult(), null);
    assert.equal(game.getQuestionIndex(), 0);
    assert.equal(game.getRemainingMs(), limit - 30000);

    clock.value += limit - 30000;
    game.update();
    assert.equal(game.getPhase(), "complete");
    assert.equal(game.getQuestionResult(), "timeout");
    assert.equal(game.getRemainingMs(), 0);
    game.update();
    const result = game.finish();
    assert.equal(result.success, false);
    assert.equal(result.correctCount, 0);
    assert.equal(result.totalCount, 1);
    assert.equal(result.errorCount, 1);
});

test("answering exactly at the total-time boundary cannot replace the timeout", () => {
    const clock = { value: 0 };
    const game = createGame(clock);
    enterFirstQuestion(game, clock);
    const answer = game.getQuestion().answer;
    clock.value += ROUND_LIMITS[0];
    assert.equal(game.answer(answer), "ignored");
    assert.equal(game.getPhase(), "complete");
    assert.equal(game.getQuestionResult(), "timeout");
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.finish().correctCount, 0);
});

test("a large frame gap carries elapsed time across stages without resetting the round clock", () => {
    const clock = { value: 0 };
    const game = createGame(clock);
    game.start();
    clock.value +=
        SEVEN_SECOND_MEMORY_COUNTDOWN_MS +
        SEVEN_SECOND_MEMORY_PREVIEW_MS +
        4000 +
        SEVEN_SECOND_MEMORY_FEEDBACK_MS;
    game.update();
    assert.equal(game.getPhase(), "question");
    assert.equal(game.getQuestionIndex(), 0);
    assert.equal(
        game.getRemainingMs(),
        ROUND_LIMITS[0] - 4000 - SEVEN_SECOND_MEMORY_FEEDBACK_MS,
    );

    clock.value += ROUND_LIMITS[0];
    game.update();
    assert.equal(game.getPhase(), "complete");
    const result = game.finish();
    assert.equal(result.totalCount, 1);
    assert.equal(result.errorCount, 1);
});

test("pause freezes countdown, preview and the shared answer clock", () => {
    const countdownClock = { value: 0 };
    const countdown = createGame(countdownClock);
    countdown.start();
    countdownClock.value += 1000;
    countdown.pause();
    countdownClock.value += 10000;
    assert.equal(countdown.getRemainingMs(), 2000);
    countdown.resume();
    countdownClock.value += 1000;
    assert.equal(countdown.getRemainingMs(), 1000);

    const previewClock = { value: 0 };
    const preview = createGame(previewClock);
    preview.start();
    previewClock.value += 3000;
    preview.update();
    previewClock.value += 1200;
    preview.pause();
    previewClock.value += 5000;
    assert.equal(
        preview.getRemainingMs(),
        SEVEN_SECOND_MEMORY_PREVIEW_MS - 1200,
    );
    preview.resume();
    previewClock.value += 800;
    assert.equal(
        preview.getRemainingMs(),
        SEVEN_SECOND_MEMORY_PREVIEW_MS - 2000,
    );

    const questionClock = { value: 0 };
    const question = createGame(questionClock);
    const limit = ROUND_LIMITS[0];
    enterFirstQuestion(question, questionClock);
    questionClock.value += 5000;
    question.pause();
    questionClock.value += 20000;
    assert.equal(question.getRemainingMs(), limit - 5000);
    assert.equal(question.answer(question.getQuestion().answer), "ignored");
    question.resume();
    questionClock.value += 1000;
    assert.equal(question.getRemainingMs(), limit - 6000);

    question.answer(question.getQuestion().answer);
    questionClock.value += 200;
    question.pause();
    questionClock.value += 5000;
    assert.equal(question.getPhase(), "feedback");
    assert.equal(question.getRemainingMs(), limit - 6200);
    question.resume();
    questionClock.value += 250;
    assert.equal(question.getRemainingMs(), limit - 6450);
});

test("invalid rounds and premature starts are rejected", () => {
    const game = new SevenSecondMemoryGame({ gameId: "G13", difficulty: 1 });
    assert.throws(() => game.start());
    assert.throws(() =>
        game.loadRound({ imageId: "bad", resource: "bad", questions: [] }),
    );
    const base = buildSevenSecondMemoryRound(() => 0.2);
    const wrongOrder = structuredClone(base);
    [wrongOrder.questions[0], wrongOrder.questions[1]] = [
        wrongOrder.questions[1],
        wrongOrder.questions[0],
    ];
    assert.throws(() => game.loadRound(wrongOrder));
    const duplicateIds = structuredClone(base);
    duplicateIds.questions[1].id = duplicateIds.questions[0].id;
    assert.throws(() => game.loadRound(duplicateIds));
    const duplicateOptions = structuredClone(base);
    duplicateOptions.questions[0].options[1] =
        duplicateOptions.questions[0].options[0];
    assert.throws(() => game.loadRound(duplicateOptions));
    const missingAnswer = structuredClone(base);
    missingAnswer.questions[0].answer = "不存在的答案";
    assert.throws(() => game.loadRound(missingAnswer));
});

test("destroy prevents later updates, answers and resume", () => {
    const clock = { value: 0 };
    const game = createGame(clock);
    game.start();
    game.destroy();
    clock.value += 10000;
    game.update();
    game.resume();
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.answer("任意答案"), "ignored");
    assert.equal(game.finish().success, false);
});

test("G13 is registered in the game factory", () => {
    registerBuiltInGames();
    assert.ok(getRegisteredGameIds().includes("G13"));
    const game = createBrainGame({ gameId: "G13", difficulty: 2 });
    assert.ok(game instanceof SevenSecondMemoryGame);
});
