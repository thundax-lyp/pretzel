import assert from "node:assert/strict";
import { test } from "node:test";
import {
    buildNumberSeries,
    SERIES_TERM_COUNT,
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
    terms: [2, 5, 10, 17, 26, 37],
    answer: 37,
    options: [37, 35, 39, 36],
    kind: "second-order",
};

test("level 1 and 2 series are arithmetic within their steps", () => {
    const level1 = buildNumberSeries(1, () => 0.3);
    assert.equal(level1.terms.length, SERIES_TERM_COUNT);
    const diff1 = level1.terms[1] - level1.terms[0];
    level1.terms.forEach((term, index) => {
        if (index > 0) assert.equal(term - level1.terms[index - 1], diff1);
    });
    assert.ok(diff1 >= 1 && diff1 <= 3);

    const level2 = buildNumberSeries(2, () => 0.8);
    const diff2 = level2.terms[1] - level2.terms[0];
    assert.ok(diff2 >= 1 && diff2 <= 5);
});

test("level 5 series follows the fibonacci relation", () => {
    const series = buildNumberSeries(5, () => 0.4);
    for (let index = 2; index < series.terms.length; index += 1) {
        assert.equal(
            series.terms[index],
            series.terms[index - 1] + series.terms[index - 2],
        );
    }
});

test("options are four unique non-negative values including the answer", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        const series = buildNumberSeries(level, () => 0.42);
        assert.equal(series.options.length, 4);
        assert.equal(new Set(series.options).size, 4);
        assert.ok(series.options.includes(series.answer));
        series.options.forEach((option) => assert.ok(option >= 0));
        assert.equal(series.answer, series.terms[series.terms.length - 1]);
    }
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
        [120000, 110000, 100000, 90000, 70000],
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
    assert.equal(frozen, 117000);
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
    assert.equal(game.getRemainingMs(), 106000);
    clock.value += 60000;
    assert.equal(game.getRemainingMs(), 106000);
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
});
