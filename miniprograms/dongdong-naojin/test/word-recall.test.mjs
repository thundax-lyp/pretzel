import assert from "node:assert/strict";
import { test } from "node:test";
import {
    ANIMAL_DISTRACTOR_POOL,
    ANIMAL_NAME_POOL,
    buildWordSet,
    WORD_LIMITS,
    WORD_RECALL_BUDGET_MS,
} from "../assets/scripts/mini-games/words/word-set.ts";
import { WordRecallGame } from "../assets/scripts/mini-games/words/word-recall-game.ts";

function createGame(difficulty, clock) {
    return new WordRecallGame({ gameId: "G09", difficulty }, () => clock.value);
}

function startRecalling(game, clock) {
    game.start();
    clock.value += game.getMemorizeMs() + 480;
    game.beginRecall();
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

test("animal names follow the five-row four-column atlas order", () => {
    assert.deepEqual(ANIMAL_NAME_POOL, [
        "蛇",
        "青蛙",
        "螃蟹",
        "霸王龙",
        "猪",
        "大象",
        "鲸鱼",
        "狮子",
        "老虎",
        "小白兔",
        "大熊猫",
        "驴",
        "哈士奇",
        "平头哥",
        "小浣熊",
        "金蛙",
        "长颈鹿",
        "企鹅",
        "狐狸",
        "鸡",
    ]);
    assert.deepEqual(ANIMAL_DISTRACTOR_POOL, [
        "豹",
        "犀牛",
        "河马",
        "斑马",
        "大白鲨",
        "小熊猫",
        "马",
        "蜗牛",
        "松鼠",
        "熊",
        "骆驼",
        "梅花鹿",
        "袋鼠",
        "金丝猴",
        "猴",
        "猩猩",
        "考拉",
        "龟",
    ]);
    assert.equal(new Set(ANIMAL_NAME_POOL).size, 20);
    assert.equal(new Set(ANIMAL_DISTRACTOR_POOL).size, 18);
    assert.equal(
        ANIMAL_DISTRACTOR_POOL.some((name) => ANIMAL_NAME_POOL.includes(name)),
        false,
    );
});

test("word sets mix only shown animals and designated distractors", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        const set = buildWordSet(level, () => 0.31);
        assert.equal(set.words.length, WORD_LIMITS[level].words);
        assert.equal(set.options.length, WORD_LIMITS[level].options);
        assert.equal(new Set(set.options).size, set.options.length);
        assert.equal(new Set(set.words).size, set.words.length);
        set.words.forEach((word) => {
            assert.ok(ANIMAL_NAME_POOL.includes(word));
            assert.ok(set.options.includes(word));
        });
        set.options
            .filter((word) => !set.words.includes(word))
            .forEach((word) =>
                assert.ok(ANIMAL_DISTRACTOR_POOL.includes(word)),
            );
    }
    assert.deepEqual(
        buildWordSet(4, () => 0.31),
        buildWordSet(4, () => 0.31),
    );
});

test("random offset sampling draws targets from the atlas and distractors separately", () => {
    const set = buildWordSet(1, () => 0);
    assert.deepEqual(set.words, ANIMAL_NAME_POOL.slice(0, 3));
    set.options
        .filter((word) => !set.words.includes(word))
        .forEach((word) =>
            assert.ok(ANIMAL_DISTRACTOR_POOL.slice(0, 3).includes(word)),
        );
});

test("submitting exactly the shown animals solves the round with the original score", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const set = buildWordSet(1, () => 0.31);
    game.loadWords(set);
    startRecalling(game, clock);
    assert.equal(game.isMemorizing(), false);
    assert.equal(game.submit(set.words), "correct");
    assert.equal(game.submit(set.words), "ignored");
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.equal(result.score, 100);
});

test("missing an animal fails the round", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const set = buildWordSet(1, () => 0.31);
    game.loadWords(set);
    startRecalling(game, clock);
    assert.equal(game.submit(set.words.slice(1)), "wrong");
    assert.equal(game.isFailed(), true);
    assert.equal(game.finish().score, 0);
});

test("choosing a distractor fails even with the right count", () => {
    const clock = { value: 1000 };
    const game = createGame(2, clock);
    const set = buildWordSet(2, () => 0.31);
    game.loadWords(set);
    startRecalling(game, clock);
    const distractor = set.options.find((word) => !set.words.includes(word));
    assert.ok(distractor !== undefined);
    const wrong = [set.words[0], set.words[1], distractor];
    assert.equal(game.submit(wrong), "wrong");
    assert.equal(game.finish().score, 0);
});

test("duplicate submissions cannot bypass the target count", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const set = buildWordSet(1, () => 0.31);
    game.loadWords(set);
    startRecalling(game, clock);
    assert.equal(
        game.submit([set.words[0], set.words[0], set.words[2]]),
        "wrong",
    );
    assert.equal(game.finish().score, 0);
});

test("recall starts only after the animation and receives the full answer budget", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const set = buildWordSet(1, () => 0.31);
    game.loadWords(set);
    game.start();
    clock.value += WORD_LIMITS[1].memorizeMs + 2000;
    assert.equal(game.isMemorizing(), true);
    assert.equal(game.isTimeout(), false);
    assert.equal(game.getRemainingMs(), WORD_RECALL_BUDGET_MS);
    assert.equal(game.submit(set.words), "ignored");
    game.beginRecall();
    clock.value += WORD_RECALL_BUDGET_MS + 1;
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.isTimeout(), true);
    assert.equal(game.submit(set.words), "ignored");
    assert.equal(game.finish().score, 0);
});

test("beginRecall is idempotent and pause preserves the answer budget", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadWords(buildWordSet(1, () => 0.31));
    game.start();
    game.beginRecall();
    clock.value += 5000;
    game.pause();
    clock.value += 10000;
    game.beginRecall();
    assert.equal(game.getRemainingMs(), 25000);
    game.resume();
    clock.value += 5000;
    assert.equal(game.getRemainingMs(), 20000);
});

test("invalid payloads are rejected", () => {
    const game = createGame(1, { value: 0 });
    const set = buildWordSet(1, () => 0.31);
    assert.throws(() =>
        game.loadWords({ words: set.words.slice(1), options: set.options }),
    );
    assert.throws(() =>
        game.loadWords({ words: set.words, options: set.options.slice(1) }),
    );
    assert.throws(() =>
        game.loadWords({
            words: set.words,
            options: [...set.options.slice(1), set.options[1]],
        }),
    );
    assert.throws(() =>
        game.loadWords({
            words: [set.words[0], set.words[0], set.words[2]],
            options: set.options,
        }),
    );
});
