import type { DifficultyLevel } from "../../data/game-config.ts";
import { ANIMAL_PORTRAITS } from "../../data/animal-portraits.ts";

export interface WordLimits {
    words: number;
    options: number;
    memorizeMs: number;
}

export const WORD_LIMITS: Record<DifficultyLevel, WordLimits> = {
    1: { words: 3, options: 6, memorizeMs: 8000 },
    2: { words: 3, options: 6, memorizeMs: 6000 },
    3: { words: 4, options: 8, memorizeMs: 6000 },
    4: { words: 5, options: 9, memorizeMs: 6000 },
    5: { words: 5, options: 9, memorizeMs: 5000 },
};

export const WORD_RECALL_BUDGET_MS = 30000;

export const ANIMAL_NAME_POOL: readonly string[] = ANIMAL_PORTRAITS.map(
    (portrait) => portrait.name,
);

export const ANIMAL_DISTRACTOR_POOL: readonly string[] = [
    "豹",
    "犀牛",
    "河马",
    "斑马",
    "大白鲨",
    "小熊猫",
    "马",
    "蜗牛",
    "松鼠",
    "熊",
    "骆驼",
    "梅花鹿",
    "袋鼠",
    "金丝猴",
    "猴",
    "猩猩",
    "考拉",
    "龟",
];

export interface WordSet {
    words: string[];
    options: string[];
}

function drawContiguous(
    pool: readonly string[],
    count: number,
    random: () => number,
): string[] {
    const start = Math.floor(random() * pool.length);
    return Array.from(
        { length: count },
        (_, offset) => pool[(start + offset) % pool.length],
    );
}

export function buildWordSet(
    difficulty: DifficultyLevel,
    random: () => number = Math.random,
): WordSet {
    const limits = WORD_LIMITS[difficulty];
    const words = drawContiguous(ANIMAL_NAME_POOL, limits.words, random);
    const distractors = drawContiguous(
        ANIMAL_DISTRACTOR_POOL,
        limits.options - limits.words,
        random,
    );
    const options = [...words, ...distractors];
    for (let index = options.length - 1; index > 0; index -= 1) {
        const target = Math.floor(random() * (index + 1));
        const swap = options[index];
        options[index] = options[target];
        options[target] = swap;
    }
    return { words, options };
}
