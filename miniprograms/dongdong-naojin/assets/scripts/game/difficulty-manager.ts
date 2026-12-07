import {
    DIFFICULTY_MULTIPLIERS,
    type DifficultyLevel,
} from "../data/game-config.ts";

export class DifficultyManager {
    static readonly MIN_LEVEL = 1;
    static readonly MAX_LEVEL = 5;

    static roll(): DifficultyLevel {
        const span =
            DifficultyManager.MAX_LEVEL - DifficultyManager.MIN_LEVEL + 1;
        const level =
            Math.floor(Math.random() * span) + DifficultyManager.MIN_LEVEL;
        return level as DifficultyLevel;
    }

    static getMultiplier(level: DifficultyLevel): number {
        return DIFFICULTY_MULTIPLIERS[level];
    }

    static getMaxScore(level: DifficultyLevel): number {
        return Math.round(100 * DifficultyManager.getMultiplier(level));
    }
}
