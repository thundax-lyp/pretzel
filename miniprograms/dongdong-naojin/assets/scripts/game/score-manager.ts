import {
    ACCURACY_SCORE,
    BASE_COMPLETION_SCORE,
    DIFFICULTY_MULTIPLIERS,
    REACTION_BASELINE_MS,
    STABILITY_SCORE,
    TIME_SCORE,
    type DifficultyLevel,
    type TimeRule,
} from "../data/game-config.ts";

export interface ScoreInput {
    success: boolean;
    correctCount: number;
    totalCount: number;
    errorCount: number;
    toleranceLimit: number;
    timeRule: TimeRule;
    remainingTimeRatio: number;
    averageReactionMs: number;
    difficulty: DifficultyLevel;
}

export class ScoreManager {
    static accuracyRatio(correctCount: number, totalCount: number): number {
        if (totalCount <= 0) return 0;
        return Math.min(1, Math.max(0, correctCount / totalCount));
    }

    static timeRatio(input: ScoreInput): number {
        if (input.timeRule === "reaction") {
            const baseline = REACTION_BASELINE_MS[input.difficulty];
            if (input.averageReactionMs <= 0) return 0;
            return Math.max(
                0,
                (baseline - input.averageReactionMs) / baseline,
            );
        }
        const ratio = Math.min(1, Math.max(0, input.remainingTimeRatio));
        if (input.timeRule === "precision" && input.errorCount === 0) {
            return 1;
        }
        return ratio;
    }

    static stabilityRatio(errorCount: number, toleranceLimit: number): number {
        if (toleranceLimit <= 0) return errorCount > 0 ? 0 : 1;
        return 1 - Math.min(1, Math.max(0, errorCount) / toleranceLimit);
    }

    static compute(input: ScoreInput): number {
        if (!input.success) return 0;
        const accuracy = ScoreManager.accuracyRatio(
            input.correctCount,
            input.totalCount,
        );
        const time = ScoreManager.timeRatio(input);
        const stability = ScoreManager.stabilityRatio(
            input.errorCount,
            input.toleranceLimit,
        );
        const raw =
            (BASE_COMPLETION_SCORE +
                ACCURACY_SCORE * accuracy +
                TIME_SCORE * time +
                STABILITY_SCORE * stability) *
            DIFFICULTY_MULTIPLIERS[input.difficulty];
        return Math.round(raw);
    }
}