import type { DifficultyLevel } from "../../data/game-config.ts";
import {
    FIND_DIFFERENCE_LIMITS,
    type FindDifferenceQuestion,
    type FindDifferenceSpot,
} from "./find-difference-game.ts";
import {
    FIND_DIFFERENCE_QUESTIONS,
    type FindDifferenceQuestionEntry,
} from "./find-difference-questions.ts";

export interface FindDifferenceRound {
    question: FindDifferenceQuestion;
    entry: FindDifferenceQuestionEntry;
    swap: boolean;
}

/**
 * 从 4 个资源包合并出的 40 道题里随机抽取一题。
 * - excludeId 用于避免和上一局重复，保证连续进入时图片内容不重复。
 * - swap 随机决定 A/B 两图的左右（上下）摆放，增加选项组合变化。
 * - 每题固定 3 处差异（manifest 上限），难度的 diffCount 超过 3 时按可用数量截取，
 *   难度差异仍通过 timeLimitMs 体现。
 */
export function buildFindDifferenceQuestion(
    difficulty: DifficultyLevel,
    random: () => number = Math.random,
    excludeId: string | null = null,
): FindDifferenceRound {
    const pool = FIND_DIFFERENCE_QUESTIONS;
    const candidates =
        excludeId !== null && pool.length > 1
            ? pool.filter((entry) => entry.id !== excludeId)
            : pool;
    const entry =
        candidates[Math.floor(random() * candidates.length)] ?? pool[0];
    if (entry === undefined) {
        throw new Error("find-difference question pool is empty");
    }
    const limit = FIND_DIFFERENCE_LIMITS[difficulty].diffCount;
    const diffs: FindDifferenceSpot[] = entry.diffs
        .slice(0, Math.min(limit, entry.diffs.length))
        .map((diff) => ({
            id: diff.id,
            kind: diff.kind,
            label: diff.label,
            center: { x: diff.center.x, y: diff.center.y },
            hitRadius: diff.hitRadius,
        }));
    return {
        question: { id: entry.id, name: entry.name, diffs },
        entry,
        swap: random() < 0.5,
    };
}
