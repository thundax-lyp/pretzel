import assert from "node:assert/strict";
import { test } from "node:test";
import {
    buildDeck,
    FLIP_SYMBOLS,
} from "../assets/scripts/mini-games/memory-flip/deck.ts";

function countSymbols(deck) {
    const counts = new Map();
    deck.forEach((symbol) => {
        counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
    });
    return counts;
}

test("deck contains every symbol exactly twice", () => {
    const deck = buildDeck(4);
    assert.equal(deck.length, 8);
    const counts = countSymbols(deck);
    assert.equal(counts.size, 4);
    counts.forEach((count) => assert.equal(count, 2));
});

test("deck clamps pair count into the symbol range", () => {
    assert.equal(buildDeck(0).length, 2);
    assert.equal(buildDeck(-3).length, 2);
    assert.equal(buildDeck(99).length, FLIP_SYMBOLS.length * 2);
});

test("deck floors fractional pair counts", () => {
    assert.equal(buildDeck(2.7).length, 4);
});

test("deck shuffle is deterministic for an injected random source", () => {
    const first = buildDeck(5, () => 0);
    const second = buildDeck(5, () => 0);
    assert.deepEqual(first, second);
    assert.equal(countSymbols(first).size, 5);
});
