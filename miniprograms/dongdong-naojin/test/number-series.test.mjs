import assert from "node:assert/strict";
import { test } from "node:test";
import {
    buildNumberSeries,
    SERIES_TERM_COUNT,
    SERIES_VISIBLE_TERM_COUNT,
} from "../assets/scripts/mini-games/series/number-series.ts";
import {
    NumberSeriesGame,
    SERIES_TIME_LIMITS,
    SERIES_TIME_WARN_MS,
} from "../assets/scripts/mini-games/series/number-series-game.ts";

function createGame(clock, difficulty = 3) {
    return new NumberSeriesGame(
        { gameId: "G06", difficulty },
        () => clock.value,
    );
}

const SAMPLE = {
    terms: [2, 5, 10, 17, 26],
    answer: 26,
    options: [26, 24, 28, 27],
    kind: "second-order",
};

function seeded(seed) {
    let state = seed + 1;
    return () => {
        state = (state * 9301 + 49297) % 233280;
        return state / 233280;
    };
}

function assertTermsFollowRule(series) {
    const terms = series.terms;
    assert.equal(terms.length, SERIES_TERM_COUNT);
    switch (series.kind) {
        case "arithmetic": {
            const step = terms[1] - terms[0];
            for (let index = 1; index < terms.length; index += 1) {
                assert.equal(terms[index] - terms[index - 1], step);
            }
            break;
        }
        case "geometric": {
            const ratio = terms[1] / terms[0];
            assert.ok(Number.isInteger(ratio) && ratio >= 2 && ratio <= 3);
            for (let index = 1; index < terms.length; index += 1) {
                assert.equal(terms[index], terms[index - 1] * ratio);
            }
            break;
        }
        case "second-order": {
            const firstDiff = terms[1] - terms[0];
            const increment = terms[2] - terms[1] - firstDiff;
            assert.ok(increment >= 1 && increment <= 3);
            for (let index = 2; index < terms.length; index += 1) {
                assert.equal(
                    terms[index] -
                        terms[index - 1] -
                        (terms[index - 1] - terms[index - 2]),
                    increment,
                );
            }
            break;
        }
        case "square": {
            const diffs = terms
                .slice(1)
                .map((term, index) => term - terms[index]);
            for (let index = 1; index < diffs.length; index += 1) {
                assert.equal(diffs[index] - diffs[index - 1], 2);
            }
            break;
        }
        case "interleaved": {
            const stepA = terms[2] - terms[0];
            const stepB = terms[3] - terms[1];
            assert.equal(terms[4] - terms[2], stepA);
            assert.equal(terms[3] - terms[1], stepB);
            break;
        }
        case "fibonacci": {
            for (let index = 2; index < terms.length; index += 1) {
                assert.equal(terms[index], terms[index - 1] + terms[index - 2]);
            }
            break;
        }
        case "multiply-add": {
            const addend = terms[1] - terms[0] * 2;
            assert.ok(addend >= -2 && addend <= 3 && addend !== 0);
            for (let index = 1; index < terms.length; index += 1) {
                assert.equal(terms[index], terms[index - 1] * 2 + addend);
            }
            break;
        }
        default:
            assert.fail(`unknown kind ${series.kind}`);
    }
}

const LEVEL_KINDS = {
    1: ["arithmetic"],
    2: ["second-order", "geometric"],
    3: ["square", "interleaved"],
    4: ["fibonacci", "multiply-add"],
    5: ["arithmetic", "geometric"],
};

test("every difficulty only uses the patterns planned for that level", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        const seen = new Set();
        for (let seed = 1; seed <= 60; seed += 1) {
            const series = buildNumberSeries(level, seeded(seed));
            assert.ok(
                LEVEL_KINDS[level].includes(series.kind),
                `level ${level} 出现了未规划的模板 ${series.kind}`,
            );
            seen.add(series.kind);
            assertTermsFollowRule(series);
            assert.equal(
                new Set(series.terms).size,
                series.terms.length,
                `level ${level} seed ${seed} 题面出现重复数字`,
            );
            assert.equal(
                series.answer,
                series.terms[SERIES_VISIBLE_TERM_COUNT],
            );
            assert.ok(
                !series.terms
                    .slice(0, SERIES_VISIBLE_TERM_COUNT)
                    .includes(series.answer),
                `level ${level} seed ${seed} 答案已经出现在题面里`,
            );
            series.terms.forEach((term) =>
                assert.ok(Number.isSafeInteger(term) && term >= 0),
            );
        }
        if (LEVEL_KINDS[level].length > 1) {
            assert.equal(seen.size, LEVEL_KINDS[level].length);
        }
    }
});

test("level 1 and level 5 keep the planned magnitude and step", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
        const level1 = buildNumberSeries(1, seeded(seed));
        const step = Math.abs(level1.terms[1] - level1.terms[0]);
        assert.ok(step >= 2 && step <= 9);
        assert.ok(level1.terms[0] >= 5 && level1.terms[0] <= 40);

        const level5 = buildNumberSeries(5, seeded(seed));
        assert.ok(level5.terms[0] >= 5);
        if (level5.kind === "arithmetic") {
            assert.ok(Math.abs(level5.terms[1] - level5.terms[0]) >= 7);
        }
    }
});

test("options are four unique values that never show a number from the puzzle", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        for (let seed = 1; seed <= 40; seed += 1) {
            const series = buildNumberSeries(level, seeded(seed));
            assert.equal(series.options.length, 4);
            assert.equal(new Set(series.options).size, 4);
            assert.ok(series.options.includes(series.answer));
            series.options.forEach((option) => assert.ok(option >= 0));
            const visible = series.terms.slice(0, SERIES_VISIBLE_TERM_COUNT);
            series.options.forEach((option) => {
                assert.ok(
                    !visible.includes(option),
                    `level ${level} seed ${seed} 的选项重复了题面数字 ${option}`,
                );
            });
            const last = visible[visible.length - 1];
            const arithmeticNext = last + (last - visible[visible.length - 2]);
            if (arithmeticNext !== series.answer) {
                assert.ok(
                    !series.options.includes(arithmeticNext),
                    `level ${level} seed ${seed} 把等差外推值 ${arithmeticNext} 当成了干扰项`,
                );
            }
        }
    }
});

test("a clean correct answer earns the full score", () => {
    const clock = { value: 0 };
    const game = createGame(clock, 1);
    game.loadSeries(SAMPLE);
    game.start();
    clock.value = 5000;
    assert.equal(
        game.tapOption(SAMPLE.options.indexOf(SAMPLE.answer)),
        "correct",
    );
    assert.equal(game.finish().score, 100);
});

test("series generation is deterministic for an injected random source", () => {
    assert.deepEqual(
        buildNumberSeries(4, () => 0.25),
        buildNumberSeries(4, () => 0.25),
    );
});

test("each difficulty starts the countdown with its own budget", () => {
    assert.deepEqual(
        [1, 2, 3, 4, 5].map((level) => SERIES_TIME_LIMITS[level]),
        [35000, 30000, 25000, 20000, 10000],
    );
    assert.equal(SERIES_TIME_WARN_MS, 10000);
    for (const difficulty of [1, 2, 3, 4, 5]) {
        const clock = { value: 500 };
        const game = createGame(clock, difficulty);
        game.loadSeries(SAMPLE);
        game.start();
        const limit = SERIES_TIME_LIMITS[difficulty];
        assert.equal(game.getTimeLimitMs(), limit);
        assert.equal(game.getRemainingMs(), limit);
        clock.value += 2500;
        assert.equal(game.getRemainingMs(), limit - 2500);
    }
});

test("each difficulty times out exactly when its budget runs out", () => {
    for (const difficulty of [1, 2, 3, 4, 5]) {
        const clock = { value: 0 };
        const game = createGame(clock, difficulty);
        game.loadSeries(SAMPLE);
        game.start();
        const limit = SERIES_TIME_LIMITS[difficulty];
        clock.value = limit - 1;
        assert.equal(game.isTimeout(), false);
        clock.value = limit;
        assert.equal(game.isTimeout(), true);
        assert.equal(game.getRemainingMs(), 0);
        assert.equal(game.tapOption(0), "ignored");
        assert.equal(game.finish().success, false);
        assert.equal(game.finish().score, 0);
    }
});

test("submitting an answer stops the countdown at that moment", () => {
    const clock = { value: 0 };
    const game = createGame(clock, 1);
    game.loadSeries(SAMPLE);
    game.start();
    clock.value += 3000;
    assert.equal(
        game.tapOption(SAMPLE.options.indexOf(SAMPLE.answer)),
        "correct",
    );
    const frozen = game.getRemainingMs();
    assert.equal(frozen, 32000);
    clock.value += 90000;
    assert.equal(game.getRemainingMs(), frozen);
    assert.equal(game.isTimeout(), false);
    assert.equal(game.finish().success, true);
});

test("a wrong answer also stops the countdown", () => {
    const clock = { value: 0 };
    const game = createGame(clock, 2);
    game.loadSeries(SAMPLE);
    game.start();
    clock.value += 4000;
    const wrong = SAMPLE.options.findIndex(
        (option) => option !== SAMPLE.answer,
    );
    assert.equal(game.tapOption(wrong), "wrong");
    assert.equal(game.getRemainingMs(), 26000);
    clock.value += 60000;
    assert.equal(game.getRemainingMs(), 26000);
    assert.equal(game.isTimeout(), false);
    assert.equal(game.finish().score, 0);
});

test("picking the right option solves the round", () => {
    const clock = { value: 1000 };
    const game = createGame(clock);
    game.loadSeries(SAMPLE);
    game.start();
    const index = SAMPLE.options.indexOf(SAMPLE.answer);
    assert.equal(game.tapOption(index), "correct");
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.ok(result.score > 0);
});

test("a wrong option ends the round with zero score", () => {
    const clock = { value: 1000 };
    const game = createGame(clock);
    game.loadSeries(SAMPLE);
    game.start();
    const index = SAMPLE.options.findIndex(
        (option) => option !== SAMPLE.answer,
    );
    assert.equal(game.tapOption(index), "wrong");
    assert.equal(game.isFailed(), true);
    assert.equal(game.tapOption(0), "ignored");
    assert.equal(game.finish().score, 0);
});

test("timeout ends the round and taps stop counting", () => {
    const clock = { value: 1000 };
    const game = createGame(clock, 2);
    game.loadSeries(SAMPLE);
    game.start();
    clock.value += SERIES_TIME_LIMITS[2] - 1;
    assert.equal(game.getRemainingMs(), 1);
    assert.equal(game.isTimeout(), false);
    clock.value += 1;
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.isTimeout(), true);
    assert.equal(game.tapOption(0), "ignored");
    assert.equal(game.finish().score, 0);
});

test("invalid series payloads are rejected", () => {
    const clock = { value: 0 };
    const game = createGame(clock);
    assert.throws(() => game.loadSeries({ ...SAMPLE, terms: [1, 2, 3] }));
    assert.throws(() => game.loadSeries({ ...SAMPLE, options: [1, 2, 3] }));
    assert.throws(() =>
        game.loadSeries({ ...SAMPLE, options: [37, 37, 38, 39] }),
    );
    assert.throws(() => game.loadSeries({ ...SAMPLE, options: [1, 2, 3, 4] }));
    // 答案必须就是第 5 项，否则界面上的问号与判定对不上。
    assert.throws(() => game.loadSeries({ ...SAMPLE, answer: 25 }));
    // 选项不能重复题面已经展示的数字。
    assert.throws(() =>
        game.loadSeries({ ...SAMPLE, options: [26, 10, 28, 27] }),
    );
    assert.throws(() =>
        game.loadSeries({
            ...SAMPLE,
            terms: [2, 5, 10, 17, -3],
            answer: -3,
            options: [-3, -1, -2, -4],
        }),
    );
});
