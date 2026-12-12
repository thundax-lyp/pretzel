import type { DifficultyLevel } from "../../data/game-config.ts";
import {
    SEVEN_SECOND_MEMORY_BANKS,
    type MemoryQuestionLevel,
    type SevenSecondMemoryImageBank,
    type SevenSecondMemoryQuestion,
} from "./question-bank.ts";

export const SEVEN_SECOND_MEMORY_COUNTDOWN_MS = 3000;
export const SEVEN_SECOND_MEMORY_PREVIEW_MS = 10000;
export const SEVEN_SECOND_MEMORY_FEEDBACK_MS = 650;
/** 七秒回忆图片所在 Asset Bundle；构建后由 pack:wechat 转为微信分包，避免主包超出 4 MB。 */
export const SEVEN_SECOND_MEMORY_BUNDLE = "qimiao-pack";

export interface SevenSecondMemoryLimit {
    questions: number;
    timeLimitMs: number;
}

/** 难度只决定本局答题总时长；抽题内容与难度无关。 */
export const SEVEN_SECOND_MEMORY_LIMITS: Record<
    DifficultyLevel,
    SevenSecondMemoryLimit
> = {
    1: { questions: 5, timeLimitMs: 120000 },
    2: { questions: 5, timeLimitMs: 110000 },
    3: { questions: 5, timeLimitMs: 100000 },
    4: { questions: 5, timeLimitMs: 90000 },
    5: { questions: 5, timeLimitMs: 70000 },
};

const QUESTION_LEVELS: readonly MemoryQuestionLevel[] = [1, 2, 3, 4, 5];

export interface SevenSecondMemoryRound {
    imageId: string;
    /** 图片在 qimiao-pack Bundle 内的路径，不含扩展名。 */
    resource: string;
    questions: SevenSecondMemoryQuestion[];
}

function randomIndex(length: number, random: () => number): number {
    const index = Math.floor(random() * length);
    return Math.max(0, Math.min(length - 1, index));
}

function shuffle(values: string[], random: () => number): string[] {
    const result = [...values];
    for (let index = result.length - 1; index > 0; index -= 1) {
        const other = randomIndex(index + 1, random);
        const value = result[index] as string;
        result[index] = result[other] as string;
        result[other] = value;
    }
    return result;
}

function cloneQuestion(
    question: SevenSecondMemoryQuestion,
    random: () => number,
): SevenSecondMemoryQuestion {
    return {
        ...question,
        options: shuffle(question.options, random),
    };
}

export function buildSevenSecondMemoryRound(
    random: () => number = Math.random,
    banks: readonly SevenSecondMemoryImageBank[] = SEVEN_SECOND_MEMORY_BANKS,
): SevenSecondMemoryRound {
    if (banks.length === 0) {
        throw new Error("seven-second memory needs at least one image bank");
    }
    const bank = banks[randomIndex(banks.length, random)];
    if (bank === undefined) {
        throw new Error("seven-second memory image bank is unavailable");
    }
    const questions = QUESTION_LEVELS.map((level) => {
        const candidates = bank.questions.filter(
            (question) => question.level === level,
        );
        if (candidates.length === 0) {
            throw new Error(
                `seven-second memory ${bank.imageId} has no level ${level} questions`,
            );
        }
        const question = candidates[randomIndex(candidates.length, random)];
        if (question === undefined) {
            throw new Error("seven-second memory question is unavailable");
        }
        return cloneQuestion(question, random);
    });
    return {
        imageId: bank.imageId,
        resource: bank.resource,
        questions,
    };
}
