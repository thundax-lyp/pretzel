import assert from "node:assert/strict";
import { test } from "node:test";
import {
    evaluateGuess,
    feedbackMessage,
    generateCode,
    generatePuzzle,
    hasAnyHit,
    isGuessSolved,
    isPuzzleUnique,
} from "../assets/scripts/mini-games/codebreaker/codebreaker.ts";
import {
    CODEBREAKER_CODE_LENGTH,
    CODEBREAKER_LIMITS,
    CODEBREAKER_PENALTY_MS,
    CODEBREAKER_TOLERANCE,
    CodebreakerGame,
} from "../assets/scripts/mini-games/codebreaker/codebreaker-game.ts";

// 设计稿中的示例题：密码 5445，4 条提示。
const DESIGN_PUZZLE = {
    code: [5, 4, 4, 5],
    clues: [
        { guess: [8, 0, 5, 4], exact: 0, misplaced: 2 },
        { guess: [3, 0, 1, 8], exact: 0, misplaced: 0 },
        { guess: [2, 5, 7, 6], exact: 0, misplaced: 1 },
        { guess: [5, 9, 0, 3], exact: 1, misplaced: 0 },
    ],
};

function mulberry32(seed) {
    let a = seed;
    return function random() {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function createGame(difficulty, clock, random = Math.random) {
    return new CodebreakerGame(
        { gameId: "G15", difficulty },
        () => clock.value,
        random,
    );
}

function typeDigits(game, digits) {
    for (const digit of digits) game.inputDigit(digit);
}

test("G15 difficulty tables: all 4-digit codes with per-difficulty time limits", () => {
    assert.equal(CODEBREAKER_CODE_LENGTH, 4);
    const expectedTimes = [120000, 100000, 90000, 70000, 40000];
    [1, 2, 3, 4, 5].forEach((level, index) => {
        assert.deepEqual(CODEBREAKER_LIMITS[level], {
            codeLength: 4,
            clueCount: 4,
            timeLimitMs: expectedTimes[index],
        });
    });
    assert.equal(CODEBREAKER_PENALTY_MS, 10000);
});

test("generateCode produces digits within 0-9 and allows repeats", () => {
    const code = generateCode(4, () => 0.42);
    assert.equal(code.length, 4);
    for (const digit of code) {
        assert.ok(digit >= 0 && digit <= 9);
    }
    assert.deepEqual(
        generateCode(4, () => 0),
        [0, 0, 0, 0],
    );
    assert.deepEqual(
        generateCode(4, () => 0.5),
        [5, 5, 5, 5],
    );
});

test("evaluateGuess counts exact and misplaced without revealing positions", () => {
    assert.deepEqual(evaluateGuess([1, 2, 3, 4], [1, 2, 3, 4]), {
        exact: 4,
        misplaced: 0,
    });
    assert.deepEqual(evaluateGuess([5, 6, 7, 8], [1, 2, 3, 4]), {
        exact: 0,
        misplaced: 0,
    });
    assert.deepEqual(evaluateGuess([1, 2, 9, 3], [1, 2, 3, 4]), {
        exact: 2,
        misplaced: 1,
    });
    // 重复数字按多重集合配对，不重复计数。
    assert.deepEqual(evaluateGuess([1, 1, 2, 2], [2, 3, 1, 1]), {
        exact: 0,
        misplaced: 3,
    });
    assert.deepEqual(evaluateGuess([1, 1, 1, 1], [1, 2, 3, 4]), {
        exact: 1,
        misplaced: 0,
    });
});

test("isGuessSolved only true on exact full match", () => {
    assert.equal(isGuessSolved([1, 2, 3, 4], [1, 2, 3, 4]), true);
    assert.equal(isGuessSolved([1, 2, 3, 0], [1, 2, 3, 4]), false);
    assert.equal(isGuessSolved([1, 2, 3], [1, 2, 3, 4]), false);
});

test("feedbackMessage matches the four sentences in the design", () => {
    assert.equal(
        feedbackMessage({ exact: 0, misplaced: 2 }, 4),
        "2个数字正确，位置都错",
    );
    assert.equal(
        feedbackMessage({ exact: 0, misplaced: 0 }, 4),
        "四个数字都不对",
    );
    assert.equal(
        feedbackMessage({ exact: 0, misplaced: 1 }, 4),
        "1个数字正确，位置不对",
    );
    assert.equal(
        feedbackMessage({ exact: 1, misplaced: 0 }, 4),
        "1个数字正确，位置也对",
    );
    assert.equal(
        feedbackMessage({ exact: 1, misplaced: 1 }, 4),
        "1个数字正确，位置也对，1个数字正确，位置不对",
    );
    assert.equal(hasAnyHit({ exact: 0, misplaced: 0 }), false);
    assert.equal(hasAnyHit({ exact: 0, misplaced: 1 }), true);
});

test("design screenshot puzzle is uniquely determined and matches its clues", () => {
    assert.equal(isPuzzleUnique(DESIGN_PUZZLE), true);
    assert.deepEqual(
        DESIGN_PUZZLE.clues.map((clue) =>
            feedbackMessage(evaluateGuess(clue.guess, DESIGN_PUZZLE.code), 4),
        ),
        [
            "2个数字正确，位置都错",
            "四个数字都不对",
            "1个数字正确，位置不对",
            "1个数字正确，位置也对",
        ],
    );
});

test("generatePuzzle creates uniquely solvable 4-digit puzzles", () => {
    for (let seed = 1; seed <= 8; seed += 1) {
        const puzzle = generatePuzzle(mulberry32(seed * 17 + 4));
        assert.equal(puzzle.code.length, 4);
        assert.equal(puzzle.clues.length, 4);
        assert.equal(isPuzzleUnique(puzzle), true);
        const used = new Set();
        for (const clue of puzzle.clues) {
            assert.equal(clue.guess.length, 4);
            // 提示猜测为互不相同的数字，且不把密码本身作为提示。
            assert.equal(new Set(clue.guess).size, 4);
            assert.notDeepEqual(clue.guess, puzzle.code);
            assert.equal(used.has(clue.guess.join("")), false);
            used.add(clue.guess.join(""));
            const feedback = evaluateGuess(clue.guess, puzzle.code);
            assert.equal(clue.exact, feedback.exact);
            assert.equal(clue.misplaced, feedback.misplaced);
            assert.ok(clue.exact <= 2);
        }
    }
});

test("game exposes 4 clues and 4 slots for every difficulty", () => {
    for (const difficulty of [1, 2, 3, 4, 5]) {
        const clock = { value: 1000 };
        const game = createGame(difficulty, clock, mulberry32(7 + difficulty));
        game.startNewRound();
        assert.equal(game.getCodeLength(), 4);
        assert.equal(game.getSlots().length, 4);
        const clues = game.getClues();
        assert.equal(clues.length, 4);
        for (const clue of clues) {
            assert.equal(clue.guess.length, 4);
        }
        // 修改返回值不会污染内部状态。
        const original = clues[0].guess[0];
        clues[0].guess[0] = (original + 1) % 10;
        assert.equal(game.getClues()[0].guess[0], original);
    }
});

test("solving the design puzzle with the right code wins the round", () => {
    const clock = { value: 1000 };
    const game = createGame(4, clock);
    game.loadPuzzle(DESIGN_PUZZLE);
    game.start();
    typeDigits(game, [5, 4, 4, 5]);
    assert.equal(game.submitGuess(), "solved");
    assert.equal(game.isSolved(), true);
    assert.equal(game.getAttempts(), 1);
    // 一次答对：40 + 30 + 20 + 10 = 100，L4 倍率 1.3 → 130。
    const result = game.finish();
    assert.equal(result.success, true);
    assert.equal(result.score, 130);
});

test("a wrong answer deducts 10 seconds and allows unlimited retries", () => {
    const clock = { value: 1000 };
    const game = createGame(4, clock);
    game.loadPuzzle(DESIGN_PUZZLE);
    game.start();
    const before = game.getRemainingMs();
    typeDigits(game, [8, 0, 5, 4]);
    assert.equal(game.submitGuess(), "wrong");
    assert.equal(game.getAttempts(), 1);
    assert.equal(game.getPenaltyMs(), 10000);
    assert.equal(game.getRemainingMs(), before - 10000);
    assert.deepEqual(game.getSlots(), [-1, -1, -1, -1]);
    assert.equal(game.isSolved(), false);
    // 再次作答正确：扣时后剩余 60 秒，2 次尝试，答错 1 次：
    // (40 + 15 + 20 × 60/70 + 9) × 1.3 ≈ 105.49 → 105。
    typeDigits(game, [5, 4, 4, 5]);
    assert.equal(game.submitGuess(), "solved");
    assert.equal(game.getAttempts(), 2);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.equal(result.score, 105);
    assert.equal(CODEBREAKER_TOLERANCE, 10);
});

test("wrong answers that exhaust the clock end the round as failure", () => {
    const clock = { value: 1000 };
    const game = createGame(5, clock);
    game.loadPuzzle(DESIGN_PUZZLE);
    game.start();
    // L5 限时 40 秒：连续答错 4 次（-40 秒）即耗尽时间。
    for (let attempt = 0; attempt < 4; attempt += 1) {
        typeDigits(game, [8, 0, 5, 4]);
        assert.equal(game.submitGuess(), "wrong");
    }
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.isTimeout(), true);
    // 超时后输入与提交都被忽略。
    typeDigits(game, [5, 4, 4, 5]);
    assert.equal(game.submitGuess(), "ignored");
    assert.equal(game.isSolved(), false);
    assert.equal(game.finish().score, 0);
});

test("timeout ends the round with zero score", () => {
    const clock = { value: 1000 };
    const game = createGame(3, clock);
    game.loadPuzzle(DESIGN_PUZZLE);
    game.start();
    clock.value = 1000 + CODEBREAKER_LIMITS[3].timeLimitMs + 1;
    assert.equal(game.getRemainingMs(), 0);
    game.inputDigit(1);
    assert.equal(game.submitGuess(), "ignored");
    assert.equal(game.finish().score, 0);
});

test("inputDigit fills slots in order and backspace clears last", () => {
    const clock = { value: 1000 };
    const game = createGame(4, clock);
    game.loadPuzzle(DESIGN_PUZZLE);
    game.start();
    typeDigits(game, [1, 2]);
    assert.deepEqual(game.getSlots(), [1, 2, -1, -1]);
    game.backspace();
    assert.deepEqual(game.getSlots(), [1, -1, -1, -1]);
    typeDigits(game, [2, 3, 4, 5]);
    assert.deepEqual(game.getSlots(), [1, 2, 3, 4]);
});

test("submitGuess rejects incomplete answers without penalty", () => {
    const clock = { value: 1000 };
    const game = createGame(4, clock);
    game.loadPuzzle(DESIGN_PUZZLE);
    game.start();
    typeDigits(game, [1, 2, 3]);
    assert.equal(game.submitGuess(), "incomplete");
    assert.equal(game.getAttempts(), 0);
    assert.equal(game.getPenaltyMs(), 0);
});

test("invalid puzzles are rejected", () => {
    const game = createGame(4, { value: 0 });
    assert.throws(() =>
        game.loadPuzzle({ code: [1, 2, 3], clues: DESIGN_PUZZLE.clues }),
    );
    assert.throws(() =>
        game.loadPuzzle({ code: [1, 2, 3, 10], clues: DESIGN_PUZZLE.clues }),
    );
    assert.throws(() =>
        game.loadPuzzle({
            code: [1, 2, 3, 4],
            clues: DESIGN_PUZZLE.clues.slice(0, 3),
        }),
    );
    assert.throws(() =>
        game.loadPuzzle({
            code: [1, 2, 3, 4],
            clues: [
                { guess: [1, 2, 3], exact: 0, misplaced: 0 },
                ...DESIGN_PUZZLE.clues.slice(1),
            ],
        }),
    );
});
