import assert from "node:assert/strict";
import { test } from "node:test";
import { RotationGame } from "../assets/scripts/mini-games/rotation/rotation-game.ts";
import {
    buildRotationQuestions,
    rotateDirection,
    ROTATION_DEGREES,
    ROTATION_LIMITS,
} from "../assets/scripts/mini-games/rotation/rotation-questions.ts";
import { registerBuiltInGames } from "../assets/scripts/mini-games/register-games.ts";
import {
    createBrainGame,
    getRegisteredGameIds,
} from "../assets/scripts/game/game-factory.ts";

function createGame(difficulty, clock) {
    return new RotationGame({ gameId: "G12", difficulty }, () => clock.value);
}

test("G12 difficulty tables match the design", () => {
    const expected = [
        { questions: 4, perQuestionMs: 9000 },
        { questions: 5, perQuestionMs: 8000 },
        { questions: 6, perQuestionMs: 7000 },
        { questions: 7, perQuestionMs: 6000 },
        { questions: 8, perQuestionMs: 5000 },
    ];
    [1, 2, 3, 4, 5].forEach((level, index) => {
        assert.deepEqual(ROTATION_LIMITS[level], expected[index]);
    });
});

test("clockwise and counter-clockwise turns resolve every angle", () => {
    assert.equal(rotateDirection(0, "cw", 90), 1);
    assert.equal(rotateDirection(0, "cw", 180), 2);
    assert.equal(rotateDirection(0, "cw", 270), 3);
    assert.equal(rotateDirection(0, "cw", 360), 0);
    assert.equal(rotateDirection(0, "ccw", 90), 3);
    assert.equal(rotateDirection(0, "ccw", 180), 2);
    assert.equal(rotateDirection(0, "ccw", 270), 1);
    assert.equal(rotateDirection(0, "ccw", 360), 0);
    assert.equal(rotateDirection(3, "cw", 90), 0);
    assert.equal(rotateDirection(3, "ccw", 90), 2);
});

test("generated questions keep four unique options and a correct answer", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        const limits = ROTATION_LIMITS[level];
        const questions = buildRotationQuestions(level, () => 0.42);
        assert.equal(questions.length, limits.questions);
        questions.forEach((question) => {
            assert.equal(new Set(question.options).size, 4);
            assert.deepEqual([...question.options].sort(), [0, 1, 2, 3]);
            assert.ok(ROTATION_DEGREES.includes(question.degrees));
            assert.equal(
                question.answer,
                rotateDirection(
                    question.start,
                    question.turn,
                    question.degrees,
                ),
            );
            assert.ok(question.options.includes(question.answer));
        });
    }
    assert.deepEqual(
        buildRotationQuestions(3, () => 0.42),
        buildRotationQuestions(3, () => 0.42),
    );
});

test("generation covers both turns and all four angles", () => {
    let seed = 7;
    const random = () => {
        seed = (seed * 48271) % 2147483647;
        return seed / 2147483647;
    };
    const questions = Array.from({ length: 60 }, (_, index) => {
        const batch = buildRotationQuestions(5, random);
        return batch[index % batch.length];
    });
    const degrees = new Set(questions.map((question) => question.degrees));
    const turns = new Set(questions.map((question) => question.turn));
    assert.deepEqual([...turns].sort(), ["ccw", "cw"]);
    assert.deepEqual([...degrees].sort(), [...ROTATION_DEGREES].sort());
});

test("picking the correct direction completes the round with full score", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadQuestions(buildRotationQuestions(1, () => 0.2));
    game.start();
    for (let index = 0; index < ROTATION_LIMITS[1].questions; index += 1) {
        const question = game.getQuestion();
        clock.value += 500;
        assert.equal(game.answer(question.answer), "correct");
    }
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.equal(result.score, 100);
});

test("a wrong pick ends the round and cannot be retried", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadQuestions(buildRotationQuestions(1, () => 0.2));
    game.start();
    const question = game.getQuestion();
    const wrong = (question.answer + 1) % 4;
    assert.equal(game.answer(wrong), "wrong");
    assert.equal(game.isFailed(), true);
    assert.equal(game.answer(question.answer), "ignored");
    assert.equal(game.finish().score, 0);
});

test("each question has its own countdown and resets after a correct pick", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadQuestions(buildRotationQuestions(1, () => 0.2));
    game.start();
    const limit = ROTATION_LIMITS[1].perQuestionMs;
    clock.value = 1000 + limit - 100;
    assert.ok(game.getRemainingMs() > 0);
    assert.equal(game.answer(game.getQuestion().answer), "correct");
    assert.equal(game.getRemainingMs(), limit);
    clock.value += limit + 1;
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.answer(0), "ignored");
    assert.equal(game.finish().score, 0);
});

test("pause freezes the per-question countdown", () => {
    const clock = { value: 1000 };
    const game = createGame(2, clock);
    game.loadQuestions(buildRotationQuestions(2, () => 0.6));
    game.start();
    clock.value += 3000;
    game.pause();
    clock.value += 20000;
    assert.equal(
        game.getRemainingMs(),
        ROTATION_LIMITS[2].perQuestionMs - 3000,
    );
    game.resume();
    clock.value += 1000;
    assert.equal(
        game.getRemainingMs(),
        ROTATION_LIMITS[2].perQuestionMs - 4000,
    );
});

test("answers are ignored before the round starts", () => {
    const game = createGame(1, { value: 0 });
    game.loadQuestions(buildRotationQuestions(1, () => 0.2));
    assert.equal(game.answer(0), "ignored");
});

test("invalid question payloads are rejected", () => {
    const game = createGame(1, { value: 0 });
    assert.throws(() => game.loadQuestions([]));
    const bad = buildRotationQuestions(1, () => 0.2);
    bad[0] = { ...bad[0], answer: (bad[0].answer + 1) % 4 };
    assert.throws(() => game.loadQuestions(bad));
    const duplicated = buildRotationQuestions(1, () => 0.2);
    duplicated[0] = { ...duplicated[0], options: [0, 0, 1, 2] };
    assert.throws(() => game.loadQuestions(duplicated));
});

test("G12 is registered in the game factory", () => {
    registerBuiltInGames();
    assert.ok(getRegisteredGameIds().includes("G12"));
    const game = createBrainGame({ gameId: "G12", difficulty: 3 });
    assert.ok(game instanceof RotationGame);
});
