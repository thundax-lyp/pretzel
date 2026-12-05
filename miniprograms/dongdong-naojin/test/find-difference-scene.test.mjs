import assert from "node:assert/strict";
import { test } from "node:test";
import {
    buildSceneQuestion,
    CURTAIN_COLORS,
    CUP_COLORS,
    DIFF_KINDS,
    POT_COLORS,
} from "../assets/scripts/mini-games/find-difference/find-difference-scene.ts";
import { FIND_DIFFERENCE_LIMITS } from "../assets/scripts/mini-games/find-difference/find-difference-game.ts";
import { FindDifferenceGame } from "../assets/scripts/mini-games/find-difference/find-difference-game.ts";

function createGame(difficulty, clock) {
    return new FindDifferenceGame({ gameId: "G11", difficulty }, () => clock.value);
}

test("G11 diff counts follow the difficulty table", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        const scene = buildSceneQuestion(level, () => 0.37);
        assert.equal(scene.question.diffs.length, FIND_DIFFERENCE_LIMITS[level].diffCount);
        const kinds = scene.question.diffs.map((diff) => diff.kind);
        assert.equal(new Set(kinds).size, kinds.length);
        kinds.forEach((kind) => assert.ok(DIFF_KINDS.includes(kind)));
    }
});

test("every declared diff actually changes between panels", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        for (const seed of [0.05, 0.23, 0.5, 0.71, 0.93]) {
            const scene = buildSceneQuestion(level, () => seed);
            scene.question.diffs.forEach((diff) => {
                if (diff.kind === "curtain") {
                    assert.notEqual(scene.base.curtain, scene.variant.curtain);
                } else if (diff.kind === "cup") {
                    assert.notEqual(scene.base.cup, scene.variant.cup);
                } else if (diff.kind === "pot") {
                    assert.notEqual(scene.base.pot, scene.variant.pot);
                } else if (diff.kind === "books") {
                    assert.notEqual(scene.base.books, scene.variant.books);
                } else {
                    assert.notEqual(scene.base.sun, scene.variant.sun);
                }
            });
            const untouched = DIFF_KINDS.filter(
                (kind) => !scene.question.diffs.some((diff) => diff.kind === kind),
            );
            untouched.forEach((kind) => {
                if (kind === "books") {
                    assert.equal(scene.base.books, scene.variant.books);
                    return;
                }
                assert.equal(scene.base[kind], scene.variant[kind]);
            });
        }
    }
});

test("scene states stay inside the palettes", () => {
    const scene = buildSceneQuestion(5, () => 0.4);
    assert.ok(CURTAIN_COLORS.includes(scene.base.curtain));
    assert.ok(CUP_COLORS.includes(scene.base.cup));
    assert.ok(POT_COLORS.includes(scene.base.pot));
    assert.ok(scene.base.books >= 1 && scene.base.books <= 2);
    assert.ok(scene.variant.books >= 2 && scene.variant.books <= 3);
});

test("diff spots stay inside the panel", () => {
    const scene = buildSceneQuestion(5, () => 0.4);
    scene.question.diffs.forEach((diff) => {
        assert.ok(Math.abs(diff.center.x) + diff.hitRadius <= 340);
        assert.ok(Math.abs(diff.center.y) + diff.hitRadius <= 220);
        assert.ok(diff.hitRadius > 0);
    });
});

test("scene generation is deterministic", () => {
    assert.deepEqual(buildSceneQuestion(4, () => 0.37), buildSceneQuestion(4, () => 0.37));
});

test("tapping every diff solves the round", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const scene = buildSceneQuestion(1, () => 0.37);
    game.loadQuestion(scene.question);
    game.start();
    assert.equal(game.getDiffCount(), 3);
    scene.question.diffs.forEach((diff) => {
        clock.value += 1500;
        assert.equal(game.tap(diff.center.x, diff.center.y), true);
    });
    assert.equal(game.isSolved(), true);
    assert.equal(game.getFoundCount(), 3);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.ok(result.score > 0);
});

test("retapping a found spot never counts as an error", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const scene = buildSceneQuestion(1, () => 0.37);
    game.loadQuestion(scene.question);
    game.start();
    const first = scene.question.diffs[0];
    assert.equal(game.tap(first.center.x, first.center.y), true);
    assert.equal(game.tap(first.center.x, first.center.y), false);
    assert.equal(game.getFoundCount(), 1);
});

test("timeout blocks further taps and scores zero", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const scene = buildSceneQuestion(1, () => 0.37);
    game.loadQuestion(scene.question);
    game.start();
    clock.value = 1000 + FIND_DIFFERENCE_LIMITS[1].timeLimitMs + 1;
    const first = scene.question.diffs[0];
    assert.equal(game.tap(first.center.x, first.center.y), false);
    assert.equal(game.finish().score, 0);
});
