import assert from "node:assert/strict";
import { test } from "node:test";
import {
    buildDeck,
    FLIP_ATLAS,
    FLIP_PATTERNS,
    getFlipPatternRect,
} from "../assets/scripts/mini-games/memory-flip/deck.ts";

function countPatterns(deck) {
    const counts = new Map();
    deck.forEach((patternId) => {
        counts.set(patternId, (counts.get(patternId) ?? 0) + 1);
    });
    return counts;
}

test("patterns are unique animal IDs covering every atlas cell", () => {
    const ids = FLIP_PATTERNS.map((pattern) => pattern.id);
    assert.equal(FLIP_PATTERNS.length, FLIP_ATLAS.rows * FLIP_ATLAS.columns);
    assert.equal(new Set(ids).size, FLIP_PATTERNS.length);
    ids.forEach((id) => assert.match(id, /^[a-z]+(?:-[a-z]+)*$/));
    const cells = new Set(
        FLIP_PATTERNS.map((pattern) => `${pattern.row}:${pattern.column}`),
    );
    const expectedCells = new Set(
        Array.from({ length: FLIP_ATLAS.rows * FLIP_ATLAS.columns }, (_, index) =>
            `${Math.floor(index / FLIP_ATLAS.columns)}:${index % FLIP_ATLAS.columns}`,
        ),
    );
    assert.deepEqual(cells, expectedCells);
});

test("every animal crop matches its equal-sized five-row four-column cell", () => {
    const cellWidth = FLIP_ATLAS.width / FLIP_ATLAS.columns;
    const cellHeight = FLIP_ATLAS.height / FLIP_ATLAS.rows;
    assert.equal(cellWidth, 128);
    assert.equal(cellHeight, 128);
    FLIP_PATTERNS.forEach((pattern) => {
        const rect = getFlipPatternRect(pattern);
        assert.deepEqual(rect, {
            x: pattern.column * cellWidth,
            y: pattern.row * cellHeight,
            width: cellWidth,
            height: cellHeight,
        }, pattern.id);
        assert.ok(rect.x >= 0 && rect.y >= 0, pattern.id);
        assert.ok(rect.x + rect.width <= FLIP_ATLAS.width, pattern.id);
        assert.ok(rect.y + rect.height <= FLIP_ATLAS.height, pattern.id);
    });
});

test("deck contains every animal exactly twice", () => {
    const deck = buildDeck(FLIP_PATTERNS.length);
    assert.equal(deck.length, FLIP_PATTERNS.length * 2);
    const counts = countPatterns(deck);
    assert.equal(counts.size, FLIP_PATTERNS.length);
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
