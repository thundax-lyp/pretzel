import type { DifficultyLevel } from "../../data/game-config.ts";
import {
    ANIMAL_PORTRAITS,
    type AnimalPortrait,
} from "../../data/animal-portraits.ts";

export const PET_WHACK_HOLES = 9;
export const PET_WHACK_TARGET_HITS = 10;
export const PET_WHACK_PENALTY_MS = 5000;
export const PET_WHACK_MISTAKE_TOLERANCE = 3;
export const PET_WHACK_FIRST_SPAWN_DELAY_MS = 400;
export const PET_WHACK_WARN_MS = 10000;

export interface PetWhackLimits {
    timeLimitMs: number;
    spawnIntervalMs: number;
    visibleMs: number;
    maxConcurrent: number;
    targetRatio: number;
}

export const PET_WHACK_LIMITS: Record<DifficultyLevel, PetWhackLimits> = {
    1: {
        timeLimitMs: 70000,
        spawnIntervalMs: 1100,
        visibleMs: 2000,
        maxConcurrent: 2,
        targetRatio: 0.75,
    },
    2: {
        timeLimitMs: 60000,
        spawnIntervalMs: 1000,
        visibleMs: 1800,
        maxConcurrent: 3,
        targetRatio: 0.7,
    },
    3: {
        timeLimitMs: 50000,
        spawnIntervalMs: 900,
        visibleMs: 1600,
        maxConcurrent: 3,
        targetRatio: 0.65,
    },
    4: {
        timeLimitMs: 40000,
        spawnIntervalMs: 800,
        visibleMs: 1400,
        maxConcurrent: 4,
        targetRatio: 0.6,
    },
    5: {
        timeLimitMs: 30000,
        spawnIntervalMs: 700,
        visibleMs: 1200,
        maxConcurrent: 4,
        targetRatio: 0.55,
    },
};

/** 会咬人的动物：拍中扣 5 秒。 */
export const PET_WHACK_FORBIDDEN_IDS: readonly string[] = [
    "snake",
    "tiger",
    "lion",
    "skunk",
    "dinosaur",
    "raccoon",
    "crab",
];

export interface PetWhackCatalog {
    targetIds: readonly string[];
    forbiddenIds: readonly string[];
}

/**
 * 按禁拍清单切分图集：清单之外的全部为可拍目标。
 * 非法清单（未知 id、重复 id、池子为空）直接抛错，不带病运行。
 */
export function buildPetWhackCatalog(
    portraits: readonly AnimalPortrait[] = ANIMAL_PORTRAITS,
    forbiddenIds: readonly string[] = PET_WHACK_FORBIDDEN_IDS,
): PetWhackCatalog {
    const known = new Set(portraits.map((portrait) => portrait.id));
    const forbidden = new Set(forbiddenIds);
    if (forbidden.size !== forbiddenIds.length) {
        throw new Error("pet whack forbidden ids must be unique");
    }
    forbidden.forEach((id) => {
        if (!known.has(id)) {
            throw new Error(`pet whack forbidden id missing from atlas: ${id}`);
        }
    });
    const targetIds = portraits
        .map((portrait) => portrait.id)
        .filter((id) => !forbidden.has(id));
    if (targetIds.length === 0) {
        throw new Error("pet whack needs at least one target animal");
    }
    if (targetIds.length + forbidden.size !== portraits.length) {
        throw new Error("pet whack pools must cover every animal exactly once");
    }
    return { targetIds, forbiddenIds: [...forbiddenIds] };
}
