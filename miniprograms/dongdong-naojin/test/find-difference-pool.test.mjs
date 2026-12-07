import assert from "node:assert/strict";
import { test } from "node:test";
import { buildFindDifferenceQuestion } from "../assets/scripts/mini-games/find-difference/find-difference-pool.ts";
import {
    FIND_DIFFERENCE_GAME_H,
    FIND_DIFFERENCE_GAME_W,
    FIND_DIFFERENCE_QUESTIONS,
} from "../assets/scripts/mini-games/find-difference/find-difference-questions.ts";
import { FindDifferenceGame } from "../assets/scripts/mini-games/find-difference/find-difference-game.ts";

function mulberry32(seed) {
    let state = seed >>> 0;
    return function () {
        state |= 0;
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

test("question pool contains 40 questions across the four asset packs", () => {
    assert.equal(FIND_DIFFERENCE_QUESTIONS.length, 40);
    const ids = FIND_DIFFERENCE_QUESTIONS.map((entry) => entry.id);
    assert.equal(new Set(ids).size, 40, "question ids must be unique");
    const packs = new Map();
    for (const entry of FIND_DIFFERENCE_QUESTIONS) {
        packs.set(entry.pack, (packs.get(entry.pack) ?? 0) + 1);
        assert.equal(entry.diffs.length, 3, `${entry.id} should have 3 diffs`);
    }
    assert.deepEqual(Object.fromEntries(packs), {
        "find-difference": 10,
        "find-difference-2": 10,
        "find-difference-3": 10,
        "find-difference-4": 10,
    });
});

test("every question references loadable image paths and in-panel centers", () => {
    for (const entry of FIND_DIFFERENCE_QUESTIONS) {
        const expectedBundle =
            entry.pack === "find-difference" ||
            entry.pack === "find-difference-2"
                ? "fd-pack-a"
                : "fd-pack-b";
        assert.equal(entry.bundle, expectedBundle, entry.id);
        assert.ok(entry.imageA.startsWith("pairs/"), entry.imageA);
        assert.ok(entry.imageB.startsWith("pairs/"), entry.imageB);
        for (const diff of entry.diffs) {
            assert.ok(diff.overlay.startsWith("diff/"), diff.overlay);
            assert.ok(
                Math.abs(diff.center.x) <= FIND_DIFFERENCE_GAME_W / 2,
                `${entry.id} ${diff.id} center.x out of panel`,
            );
            assert.ok(
                Math.abs(diff.center.y) <= FIND_DIFFERENCE_GAME_H / 2,
                `${entry.id} ${diff.id} center.y out of panel`,
            );
            assert.ok(diff.hitRadius > 0, `${entry.id} ${diff.id} hitRadius`);
        }
    }
});

test("buildFindDifferenceQuestion is deterministic with the same random source", () => {
    const make = () =>
        buildFindDifferenceQuestion(3, mulberry32(20240517), null);
    const first = make();
    const second = make();
    assert.equal(first.entry.id, second.entry.id);
    assert.equal(first.swap, second.swap);
    assert.deepEqual(first.question.diffs, second.question.diffs);
});

test("excludeId prevents repeating the previous question", () => {
    const random = mulberry32(98765);
    let previous = null;
    const seen = new Set();
    for (let i = 0; i < 60; i += 1) {
        const built = buildFindDifferenceQuestion(1, random, previous);
        assert.notEqual(
            built.entry.id,
            previous,
            "consecutive rounds must not repeat",
        );
        previous = built.entry.id;
        seen.add(built.entry.id);
    }
});

test("the whole pool is reachable over many rounds (full asset coverage)", () => {
    const random = mulberry32(1234567);
    let previous = null;
    const seen = new Set();
    for (let i = 0; i < 500; i += 1) {
        const built = buildFindDifferenceQuestion(5, random, previous);
        previous = built.entry.id;
        seen.add(built.entry.id);
    }
    assert.equal(seen.size, 40, "all 40 questions should be reachable");
    const packs = new Set();
    for (const id of seen) {
        const entry = FIND_DIFFERENCE_QUESTIONS.find((item) => item.id === id);
        assert.ok(entry, `missing entry for ${id}`);
        packs.add(entry.pack);
    }
    assert.equal(packs.size, 4, "all four packs should appear");
});

test("swap is a boolean and the question keeps the entry identity", () => {
    const built = buildFindDifferenceQuestion(2, mulberry32(42), null);
    assert.equal(typeof built.swap, "boolean");
    assert.equal(built.question.id, built.entry.id);
    assert.equal(built.question.diffs.length, built.entry.diffs.length);
    built.question.diffs.forEach((diff, index) => {
        assert.equal(diff.id, built.entry.diffs[index]?.id);
    });
});

test("higher difficulties still use every available diff (3 per question)", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        const built = buildFindDifferenceQuestion(
            level,
            mulberry32(level * 7 + 1),
            null,
        );
        assert.equal(built.question.diffs.length, 3);
    }
});

test("tapping every diff center solves a pooled round", () => {
    const clock = { value: 1000 };
    const built = buildFindDifferenceQuestion(1, mulberry32(314), null);
    const game = new FindDifferenceGame(
        { gameId: "G11", difficulty: 1 },
        () => clock.value,
    );
    game.loadQuestion(built.question);
    game.start();
    assert.equal(game.getDiffCount(), 3);
    for (const diff of built.question.diffs) {
        clock.value += 1200;
        assert.equal(game.tap(diff.center.x, diff.center.y), true, diff.id);
    }
    assert.equal(game.isSolved(), true);
    assert.equal(game.getFoundCount(), 3);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.ok(result.score > 0);
});
