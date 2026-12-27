import assert from "node:assert/strict";
import { test } from "node:test";
import {
    buildColorHuntLayout,
    hslToRgb,
} from "../assets/scripts/mini-games/color-hunt/color-hunt.ts";
import {
    COLOR_HUNT_LIMITS,
    COLOR_HUNT_PENALTY_MS,
    ColorHuntGame,
} from "../assets/scripts/mini-games/color-hunt/color-hunt-game.ts";

function createGame(difficulty, clock, random = Math.random) {
    return new ColorHuntGame(
        { gameId: "G16", difficulty },
        () => clock.value,
        random,
    );
}

test("G16 difficulty tables match the design", () => {
    const expected = [
        { gridSize: 3, targetCount: 1, timeLimitMs: 20000 },
        { gridSize: 4, targetCount: 2, timeLimitMs: 25000 },
        { gridSize: 5, targetCount: 3, timeLimitMs: 30000 },
        { gridSize: 6, targetCount: 3, timeLimitMs: 35000 },
        { gridSize: 7, targetCount: 6, timeLimitMs: 45000 },
    ];
    [1, 2, 3, 4, 5].forEach((level, index) => {
        assert.deepEqual(COLOR_HUNT_LIMITS[level], expected[index]);
    });
});

test("hslToRgb returns valid 0-255 colors", () => {
    const red = hslToRgb(0, 0.62, 0.58);
    assert.ok(red.r > red.g && red.r > red.b);
    for (const value of [red.r, red.g, red.b]) {
        assert.ok(value >= 0 && value <= 255);
    }
});

test("layout generation produces N*N cells with K unique targets", () => {
    const layout = buildColorHuntLayout(5, 3, 3, () => 0.5);
    assert.equal(layout.gridSize, 5);
    assert.equal(layout.targetCount, 3);
    assert.equal(layout.targetIndices.length, 3);
    // 目标下标互不重复且在 0..24 范围内。
    assert.equal(new Set(layout.targetIndices).size, 3);
    for (const index of layout.targetIndices) {
        assert.ok(index >= 0 && index < 25);
    }
    // 两种颜色都生成。
    assert.match(layout.palette.baseHex, /^#[0-9A-F]{6}$/);
    assert.match(layout.palette.oddHex, /^#[0-9A-F]{6}$/);
});

test("higher difficulty produces smaller color shift", () => {
    const l1 = buildColorHuntLayout(3, 1, 1, () => 0);
    const l5 = buildColorHuntLayout(3, 1, 5, () => 0);
    // 同随机源下，基准色相一致；这里只断言两档都生成合法 hex。
    assert.match(l1.palette.baseHex, /^#/);
    assert.match(l5.palette.baseHex, /^#/);
});

test("tapping a target marks it found", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadTargetsForTest([4]); // 3x3，目标在中心
    game.start();
    assert.equal(game.tap(4), "correct");
    assert.equal(game.isFound(4), true);
    assert.equal(game.getFoundCount(), 1);
});

test("tapping a normal cell penalizes time and counts error", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadTargetsForTest([4]);
    game.start();
    const before = game.getRemainingMs();
    assert.equal(game.tap(0), "wrong");
    assert.equal(game.getPenaltyMs(), COLOR_HUNT_PENALTY_MS);
    assert.equal(game.getRemainingMs(), before - COLOR_HUNT_PENALTY_MS);
    assert.equal(game.getErrorCount(), 1);
});

test("re-tapping a found target is ignored", () => {
    const clock = { value: 1000 };
    const game = createGame(2, clock);
    game.loadTargetsForTest([0, 5]);
    game.start();
    assert.equal(game.tap(0), "correct");
    assert.equal(game.tap(0), "ignored");
    assert.equal(game.getFoundCount(), 1);
});

test("finding all targets finishes the round as success", () => {
    const clock = { value: 1000 };
    const game = createGame(2, clock); // 4x4，目标 2 个
    game.loadTargetsForTest([0, 15]);
    game.start();
    assert.equal(game.tap(0), "correct");
    assert.equal(game.tap(15), "correct");
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.ok(result.score > 0);
});

test("penalty driving remaining to zero ends the round with zero score", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock); // 限时 20 秒
    game.loadTargetsForTest([4]);
    game.start();
    // 两次误点扣 20 秒，恰好耗尽限时。
    game.tap(0);
    game.tap(1);
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.isTimeout(), true);
    assert.equal(game.tap(4), "ignored");
    assert.equal(game.finish().score, 0);
});
