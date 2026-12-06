import assert from "node:assert/strict";
import { test } from "node:test";
import {
    buildDeck,
    FLIP_ATLASES,
    FLIP_PATTERNS,
} from "../assets/scripts/mini-games/memory-flip/deck.ts";

function countPatterns(deck) {
    const counts = new Map();
    deck.forEach((patternId) => {
        counts.set(patternId, (counts.get(patternId) ?? 0) + 1);
    });
    return counts;
}

test("patterns are unique animal IDs from both specified atlases", () => {
    const ids = FLIP_PATTERNS.map((pattern) => pattern.id);
    assert.equal(new Set(ids).size, FLIP_PATTERNS.length);
    ids.forEach((id) => assert.match(id, /^[a-z]+(?:-[a-z]+)*$/));
    assert.deepEqual(
        new Set(FLIP_PATTERNS.map((pattern) => pattern.atlas)),
        new Set(["4leg", "0leg"]),
    );
    const firstRoundIds = new Set(buildDeck(2));
    const firstRoundAtlases = new Set(
        FLIP_PATTERNS.filter((pattern) => firstRoundIds.has(pattern.id))
            .map((pattern) => pattern.atlas),
    );
    assert.deepEqual(firstRoundAtlases, new Set(["4leg", "0leg"]));
});

test("every animal crop stays inside its source atlas", () => {
    FLIP_PATTERNS.forEach((pattern) => {
        const atlas = FLIP_ATLASES[pattern.atlas];
        const { x, y, width, height } = pattern.rect;
        assert.ok(x >= 0 && y >= 0, pattern.id);
        assert.ok(width > 0 && height > 0, pattern.id);
        assert.ok(x + width <= atlas.width, pattern.id);
        assert.ok(y + height <= atlas.height, pattern.id);
    });
});

test("deck contains every animal exactly twice", () => {
    const deck = buildDeck(4);
    assert.equal(deck.length, 8);
    const counts = countPatterns(deck);
    assert.equal(counts.size, 4);
    counts.forEach((count) => assert.equal(count, 2));
});

test("deck clamps pair count into the animal pattern range", () => {
    assert.equal(buildDeck(0).length, 2);
    assert.equal(buildDeck(-3).length, 2);
    assert.equal(buildDeck(99).length, FLIP_PATTERNS.length * 2);
});

test("deck floors fractional pair counts", () => {
    assert.equal(buildDeck(2.7).length, 4);
});

test("deck shuffle is deterministic for an injected random source", () => {
    const first = buildDeck(5, () => 0);
    const second = buildDeck(5, () => 0);
    assert.deepEqual(first, second);
    assert.equal(countPatterns(first).size, 5);
});
