import assert from "node:assert/strict";
import { test } from "node:test";
import { buildDeck } from "../assets/scripts/mini-games/memory-flip/deck.ts";
import {
    ANIMAL_PORTRAIT_ATLAS,
    ANIMAL_PORTRAITS,
    getAnimalPortraitRect,
} from "../assets/scripts/data/animal-portraits.ts";

function countPatterns(deck) {
    const counts = new Map();
    deck.forEach((patternId) => {
        counts.set(patternId, (counts.get(patternId) ?? 0) + 1);
    });
    return counts;
}

test("patterns are unique animal IDs covering every atlas cell", () => {
    const ids = ANIMAL_PORTRAITS.map((pattern) => pattern.id);
    assert.equal(
        ANIMAL_PORTRAITS.length,
        ANIMAL_PORTRAIT_ATLAS.rows * ANIMAL_PORTRAIT_ATLAS.columns,
    );
    assert.equal(new Set(ids).size, ANIMAL_PORTRAITS.length);
    ids.forEach((id) => assert.match(id, /^[a-z]+(?:-[a-z]+)*$/));
    const cells = new Set(
        ANIMAL_PORTRAITS.map((pattern) => `${pattern.row}:${pattern.column}`),
    );
    const expectedCells = new Set(
        Array.from(
            {
                length:
                    ANIMAL_PORTRAIT_ATLAS.rows * ANIMAL_PORTRAIT_ATLAS.columns,
            },
            (_, index) =>
                `${Math.floor(index / ANIMAL_PORTRAIT_ATLAS.columns)}:${index % ANIMAL_PORTRAIT_ATLAS.columns}`,
        ),
    );
    assert.deepEqual(cells, expectedCells);
});

test("every animal crop matches its equal-sized five-row four-column cell", () => {
    const cellWidth =
        ANIMAL_PORTRAIT_ATLAS.width / ANIMAL_PORTRAIT_ATLAS.columns;
    const cellHeight =
        ANIMAL_PORTRAIT_ATLAS.height / ANIMAL_PORTRAIT_ATLAS.rows;
    assert.equal(cellWidth, 128);
    assert.equal(cellHeight, 128);
    ANIMAL_PORTRAITS.forEach((pattern) => {
        const rect = getAnimalPortraitRect(pattern);
        assert.deepEqual(
            rect,
            {
                x: pattern.column * cellWidth,
                y: pattern.row * cellHeight,
                width: cellWidth,
                height: cellHeight,
            },
            pattern.id,
        );
        assert.ok(rect.x >= 0 && rect.y >= 0, pattern.id);
        assert.ok(
            rect.x + rect.width <= ANIMAL_PORTRAIT_ATLAS.width,
            pattern.id,
        );
        assert.ok(
            rect.y + rect.height <= ANIMAL_PORTRAIT_ATLAS.height,
            pattern.id,
        );
    });
});

test("deck contains every animal exactly twice", () => {
    const deck = buildDeck(ANIMAL_PORTRAITS.length);
    assert.equal(deck.length, ANIMAL_PORTRAITS.length * 2);
    const counts = countPatterns(deck);
    assert.equal(counts.size, ANIMAL_PORTRAITS.length);
    counts.forEach((count) => assert.equal(count, 2));
});

test("deck clamps pair count into the animal pattern range", () => {
    assert.equal(buildDeck(0).length, 2);
    assert.equal(buildDeck(-3).length, 2);
    assert.equal(buildDeck(99).length, ANIMAL_PORTRAITS.length * 2);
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
