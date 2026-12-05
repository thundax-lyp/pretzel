import assert from "node:assert/strict";
import { test } from "node:test";
import {
    buildWordSet,
    SYNONYM_PAIRS,
    WORD_LIMITS,
    WORD_RECALL_BUDGET_MS,
} from "../assets/scripts/mini-games/words/word-set.ts";
import { WordRecallGame } from "../assets/scripts/mini-games/words/word-recall-game.ts";

function createGame(difficulty, clock) {
    return new WordRecallGame({ gameId: "G09", difficulty }, () => clock.value);
}

test("G09 difficulty tables match the design", () => {
    assert.deepEqual(WORD_LIMITS, {
        1: { words: 3, options: 6, memorizeMs: 8000 },
        2: { words: 3, options: 6, memorizeMs: 6000 },
        3: { words: 4, options: 8, memorizeMs: 6000 },
        4: { words: 5, options: 9, memorizeMs: 6000 },
        5: { words: 5, options: 9, memorizeMs: 5000 },
    });
});

test("word sets keep words inside unique options", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        const set = buildWordSet(level, () => 0.31);
        assert.equal(set.words.length, WORD_LIMITS[level].words);
        assert.equal(set.options.length, WORD_LIMITS[level].options);
        assert.equal(new Set(set.options).size, set.options.length);
        assert.equal(new Set(set.words).size, set.words.length);
        set.words.forEach((word) => assert.ok(set.options.includes(word)));
    }
    assert.deepEqual(buildWordSet(4, () => 0.31), buildWordSet(4, () => 0.31));
});

test("level 5 adds a synonym distractor", () => {
    const set = buildWordSet(5, () => 0.82);
    const partner = set.words
        .map((word) => {
            const pair = SYNONYM_PAIRS.find(([left]) => left === word);
            return pair === undefined ? null : pair[1];
        })
        .find((word) => word !== null);
    assert.ok(partner !== undefined && partner !== null);
    assert.ok(set.options.includes(partner));
});

test("submitting exactly the shown words solves the round", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const set = buildWordSet(1, () => 0.31);
    game.loadWords(set);
    game.start();
    clock.value += WORD_LIMITS[1].memorizeMs + 1000;
    assert.equal(game.isMemorizing(), false);
    assert.equal(game.submit(set.words), "correct");
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.ok(result.score > 0);
});

test("missing a word fails the round", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const set = buildWordSet(1, () => 0.31);
    game.loadWords(set);
    game.start();
    clock.value += WORD_LIMITS[1].memorizeMs + 1000;
    assert.equal(game.submit(set.words.slice(1)), "wrong");
    assert.equal(game.isFailed(), true);
    assert.equal(game.finish().score, 0);
});

test("choosing a wrong option fails even with the right count", () => {
    const clock = { value: 1000 };
    const game = createGame(2, clock);
    const set = buildWordSet(2, () => 0.31);
    game.loadWords(set);
    game.start();
    clock.value += WORD_LIMITS[2].memorizeMs + 1000;
    const distractor = set.options.find((word) => !set.words.includes(word));
    assert.ok(distractor !== undefined);
    const wrong = [set.words[0], set.words[1], distractor];
    assert.equal(game.submit(wrong), "wrong");
    assert.equal(game.finish().score, 0);
});

test("submissions are ignored while memorizing or after timeout", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const set = buildWordSet(1, () => 0.31);
    game.loadWords(set);
    game.start();
    assert.equal(game.isMemorizing(), true);
    assert.equal(game.submit(set.words), "ignored");
    clock.value = 1000 + WORD_LIMITS[1].memorizeMs + WORD_RECALL_BUDGET_MS + 1;
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.submit(set.words), "ignored");
    assert.equal(game.finish().score, 0);
});

test("invalid payloads are rejected", () => {
    const game = createGame(1, { value: 0 });
    const set = buildWordSet(1, () => 0.31);
    assert.throws(() => game.loadWords({ words: set.words.slice(1), options: set.options }));
    assert.throws(() => game.loadWords({ words: set.words, options: set.options.slice(1) }));
    assert.throws(() =>
        game.loadWords({ words: set.words, options: [...set.options.slice(1), set.options[1]] }),
    );
});
