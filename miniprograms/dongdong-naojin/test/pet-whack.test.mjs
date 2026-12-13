import assert from "node:assert/strict";
import { test } from "node:test";
import {
    PET_WHACK_FORBIDDEN_IDS,
    PET_WHACK_LIMITS,
    PET_WHACK_PENALTY_MS,
    PET_WHACK_TARGET_HITS,
    buildPetWhackCatalog,
} from "../assets/scripts/mini-games/pet-whack/pet-whack-setup.ts";
import { PetWhackGame } from "../assets/scripts/mini-games/pet-whack/pet-whack-game.ts";
import { ANIMAL_PORTRAITS } from "../assets/scripts/data/animal-portraits.ts";
import { registerBuiltInGames } from "../assets/scripts/mini-games/register-games.ts";
import {
    createBrainGame,
    getRegisteredGameIds,
} from "../assets/scripts/game/game-factory.ts";

function createGame(difficulty, clock, random = () => 0) {
    return new PetWhackGame(
        { gameId: "G14", difficulty },
        random,
        () => clock.value,
    );
}

function occupiedHoles(game) {
    const holes = [];
    for (let hole = 0; hole < 9; hole += 1) {
        if (game.getAnimalAt(hole) !== null) holes.push(hole);
    }
    return holes;
}

function hasInstance(game, instanceId) {
    return occupiedHoles(game).some(
        (hole) => game.getAnimalAt(hole)?.instanceId === instanceId,
    );
}

test("G14 difficulty tables match the design", () => {
    const expected = [
        {
            timeLimitMs: 70000,
            spawnIntervalMs: 1100,
            visibleMs: 2000,
            maxConcurrent: 2,
            targetRatio: 0.75,
        },
        {
            timeLimitMs: 60000,
            spawnIntervalMs: 1000,
            visibleMs: 1800,
            maxConcurrent: 3,
            targetRatio: 0.7,
        },
        {
            timeLimitMs: 50000,
            spawnIntervalMs: 900,
            visibleMs: 1600,
            maxConcurrent: 3,
            targetRatio: 0.65,
        },
        {
            timeLimitMs: 40000,
            spawnIntervalMs: 800,
            visibleMs: 1400,
            maxConcurrent: 4,
            targetRatio: 0.6,
        },
        {
            timeLimitMs: 30000,
            spawnIntervalMs: 700,
            visibleMs: 1200,
            maxConcurrent: 4,
            targetRatio: 0.55,
        },
    ];
    [1, 2, 3, 4, 5].forEach((level, index) => {
        assert.deepEqual(PET_WHACK_LIMITS[level], expected[index]);
    });
});

test("forbidden and target pools split the atlas without overlap", () => {
    const catalog = buildPetWhackCatalog();
    assert.equal(catalog.forbiddenIds.length, PET_WHACK_FORBIDDEN_IDS.length);
    assert.equal(catalog.targetIds.length, 20 - PET_WHACK_FORBIDDEN_IDS.length);
    const union = new Set([...catalog.targetIds, ...catalog.forbiddenIds]);
    assert.equal(union.size, ANIMAL_PORTRAITS.length);
    assert.equal(
        catalog.targetIds.some((id) => catalog.forbiddenIds.includes(id)),
        false,
    );
    assert.ok(catalog.forbiddenIds.includes("raccoon"));
    assert.ok(catalog.targetIds.includes("rabbit"));
});

test("invalid animal pools are rejected", () => {
    assert.throws(() =>
        buildPetWhackCatalog(ANIMAL_PORTRAITS, ["snake", "snake"]),
    );
    assert.throws(() => buildPetWhackCatalog(ANIMAL_PORTRAITS, ["unknown"]));
    assert.throws(() =>
        buildPetWhackCatalog(
            ANIMAL_PORTRAITS,
            ANIMAL_PORTRAITS.map((portrait) => portrait.id),
        ),
    );
});

test("animals only appear after the preparation delay", () => {
    const clock = { value: 0 };
    const game = createGame(1, clock);
    game.start();
    game.update();
    assert.equal(game.getActiveCount(), 0);
    clock.value = 399;
    game.update();
    assert.equal(game.getActiveCount(), 0);
    clock.value = 400;
    game.update();
    assert.equal(game.getActiveCount(), 1);
});

test("one long frame spawns at most one animal", () => {
    const clock = { value: 0 };
    const game = createGame(1, clock);
    game.start();
    clock.value = 5000;
    game.update();
    assert.equal(game.getActiveCount(), 1);
    game.update();
    assert.equal(game.getActiveCount(), 1);
});

test("a spawned animal retracts after its visible window", () => {
    const clock = { value: 0 };
    const game = createGame(1, clock);
    game.start();
    clock.value = 400;
    game.update();
    const first = game.getAnimalAt(occupiedHoles(game)[0]);
    assert.ok(first !== null);
    clock.value = 400 + PET_WHACK_LIMITS[1].visibleMs - 1;
    game.update();
    assert.equal(hasInstance(game, first.instanceId), true);
    clock.value = 400 + PET_WHACK_LIMITS[1].visibleMs;
    game.update();
    assert.equal(hasInstance(game, first.instanceId), false);
});

test("a spawned animal is unique among occupied holes", () => {
    const clock = { value: 0 };
    const game = createGame(1, clock, () => 0.5);
    game.start();
    for (let index = 0; index < 6; index += 1) {
        clock.value += 1100;
        game.update();
    }
    const ids = occupiedHoles(game).map(
        (hole) => game.getAnimalAt(hole)?.animalId,
    );
    assert.equal(new Set(ids).size, ids.length);
});

test("tapping target animals ten times clears the round", () => {
    const clock = { value: 0 };
    const game = createGame(1, clock);
    game.start();
    let hits = 0;
    while (hits < PET_WHACK_TARGET_HITS) {
        clock.value += 1100;
        game.update();
        const holes = occupiedHoles(game);
        assert.equal(holes.length, 1);
        const outcome = game.tap(holes[0]);
        if (outcome === "correct" || outcome === "solved") hits += 1;
        assert.notEqual(outcome, "wrong");
    }
    assert.equal(game.getHits(), PET_WHACK_TARGET_HITS);
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.equal(result.correctCount, PET_WHACK_TARGET_HITS);
    assert.ok(result.score > 90);
});

test("tapping a biting animal costs five seconds and retracts it", () => {
    const clock = { value: 0 };
    const game = createGame(1, clock, () => 0.99);
    game.start();
    clock.value = 400;
    game.update();
    const holes = occupiedHoles(game);
    assert.equal(holes.length, 1);
    const hole = holes[0];
    assert.equal(game.getAnimalAt(hole)?.isTarget, false);
    const before = game.getRemainingMs();
    assert.equal(game.tap(hole), "wrong");
    assert.equal(game.getRemainingMs(), before - PET_WHACK_PENALTY_MS);
    assert.equal(game.getPenaltyMs(), PET_WHACK_PENALTY_MS);
    assert.equal(game.getMistakeCount(), 1);
    // 同一格位再次点击按空洞处理，不会重复扣时。
    assert.equal(game.tap(hole), "empty");
    assert.equal(game.getPenaltyMs(), PET_WHACK_PENALTY_MS);
    assert.equal(game.getMistakeCount(), 1);
});

test("the countdown freezes once the round is solved", () => {
    const clock = { value: 0 };
    const game = createGame(1, clock);
    game.start();
    let hits = 0;
    while (hits < PET_WHACK_TARGET_HITS) {
        clock.value += 1100;
        game.update();
        const outcome = game.tap(occupiedHoles(game)[0]);
        if (outcome === "correct" || outcome === "solved") hits += 1;
    }
    const remaining = game.getRemainingMs();
    clock.value += 5000;
    assert.equal(game.getRemainingMs(), remaining);
    assert.equal(game.finish().success, true);
});

test("tapping an empty hole has no cost", () => {
    const clock = { value: 0 };
    const game = createGame(1, clock);
    game.start();
    clock.value = 400;
    game.update();
    const holes = occupiedHoles(game);
    const emptyHole = [0, 1, 2, 3, 4, 5, 6, 7, 8].find(
        (hole) => !holes.includes(hole),
    );
    const before = game.getRemainingMs();
    assert.equal(game.tap(emptyHole), "empty");
    assert.equal(game.getRemainingMs(), before);
    assert.equal(game.getPenaltyMs(), 0);
    assert.equal(game.getHits(), 0);
    assert.equal(game.getMistakeCount(), 0);
});

test("time runs out without enough hits and the round fails", () => {
    const clock = { value: 0 };
    const game = createGame(5, clock);
    game.start();
    clock.value = PET_WHACK_LIMITS[5].timeLimitMs;
    game.update();
    assert.equal(game.isTimeout(), true);
    assert.equal(game.tap(0), "ignored");
    const result = game.finish();
    assert.equal(result.success, false);
    assert.equal(result.score, 0);
});

test("a mistake that empties the clock ends the round immediately", () => {
    const clock = { value: 0 };
    const game = createGame(5, clock, () => 0.99);
    game.start();
    // 在只剩 3 秒时生成一只会咬人的动物，再误拍一次。
    clock.value = PET_WHACK_LIMITS[5].timeLimitMs - 3400;
    game.update();
    const hole = occupiedHoles(game)[0];
    assert.equal(game.getAnimalAt(hole)?.isTarget, false);
    clock.value += 400;
    assert.equal(game.tap(hole), "wrong");
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.isTimeout(), true);
});

test("pausing freezes both the countdown and the spawn rhythm", () => {
    const clock = { value: 0 };
    const game = createGame(1, clock);
    game.start();
    clock.value = 400;
    game.update();
    const first = game.getAnimalAt(occupiedHoles(game)[0]);
    assert.ok(first !== null);
    const remaining = game.getRemainingMs();
    game.pause();
    clock.value = 9000;
    game.update();
    assert.equal(game.getRemainingMs(), remaining);
    assert.equal(hasInstance(game, first.instanceId), true);
    game.resume();
    assert.equal(game.getRemainingMs(), remaining);
    clock.value = 9000 + PET_WHACK_LIMITS[1].visibleMs;
    game.update();
    assert.equal(hasInstance(game, first.instanceId), false);
});

test("taps before start are ignored", () => {
    const clock = { value: 0 };
    const game = createGame(1, clock);
    assert.equal(game.tap(0), "ignored");
    assert.equal(game.getHits(), 0);
});

test("G14 is registered in the game factory", () => {
    registerBuiltInGames();
    assert.ok(getRegisteredGameIds().includes("G14"));
    const game = createBrainGame({ gameId: "G14", difficulty: 3 });
    assert.ok(game instanceof PetWhackGame);
});
