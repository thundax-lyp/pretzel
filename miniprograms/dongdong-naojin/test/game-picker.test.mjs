import assert from "node:assert/strict";
import { test } from "node:test";
import { pickNextGame } from "../assets/scripts/game/game-picker.ts";

const POOL = [
    "G01",
    "G02",
    "G03",
    "G04",
    "G05",
    "G06",
    "G07",
    "G08",
    "G09",
    "G10",
    "G11",
];

test("continue never repeats the current game", () => {
    POOL.forEach((current) => {
        [0, 0.13, 0.5, 0.87, 0.999].forEach((seed) => {
            const next = pickNextGame(current, POOL, () => seed);
            assert.notEqual(next, current);
            assert.ok(POOL.includes(next));
        });
    });
});

test("every other game can be reached from a given game", () => {
    POOL.forEach((current) => {
        const reached = new Set();
        for (let step = 0; step < 200; step += 1) {
            reached.add(pickNextGame(current, POOL, () => step / 200));
        }
        assert.equal(reached.size, POOL.length - 1);
        assert.ok(!reached.has(current));
    });
});

test("random selection stays uniform across candidates", () => {
    let state = 123456789;
    const random = () => {
        state = (state * 1103515245 + 12345) % 2147483648;
        return state / 2147483648;
    };
    const current = "G05";
    const draws = 5000;
    const counts = new Map();
    for (let index = 0; index < draws; index += 1) {
        const next = pickNextGame(current, POOL, random);
        counts.set(next, (counts.get(next) ?? 0) + 1);
    }
    const expected = draws / (POOL.length - 1);
    for (const gameId of POOL) {
        if (gameId === current) {
            assert.equal(counts.has(gameId), false);
            continue;
        }
        const count = counts.get(gameId) ?? 0;
        assert.ok(
            Math.abs(count - expected) < expected * 0.12,
            `${gameId} drawn ${count}, expected about ${expected}`,
        );
    }
});

test("a single-game pool falls back to that game", () => {
    assert.equal(
        pickNextGame("G01", ["G01"], () => 0.5),
        "G01",
    );
});

test("edge random values stay inside the candidate range", () => {
    assert.equal(
        pickNextGame("G01", POOL, () => 1),
        "G11",
    );
    assert.equal(
        pickNextGame("G11", POOL, () => 1),
        "G10",
    );
    assert.equal(
        pickNextGame("G05", POOL, () => 0),
        "G01",
    );
});

test("unknown current game still yields a pool member", () => {
    const next = pickNextGame("G99", POOL, () => 0.3);
    assert.ok(POOL.includes(next));
});
