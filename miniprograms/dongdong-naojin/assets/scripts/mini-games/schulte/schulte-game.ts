import type { DifficultyLevel } from "../../data/game-config.ts";
import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";

export type SchulteTapOutcome = "correct" | "wrong" | "ignored";

export interface SchulteLimits {
    size: number;
    timeLimitMs: number;
}

export const SCHULTE_LIMITS: Record<DifficultyLevel, SchulteLimits> = {
    1: { size: 3, timeLimitMs: 30000 },
    2: { size: 3, timeLimitMs: 25000 },
    3: { size: 4, timeLimitMs: 45000 },
    4: { size: 4, timeLimitMs: 40000 },
    5: { size: 5, timeLimitMs: 65000 },
};

export const SCHULTE_PENALTY_MS = 1000;

export class SchulteGame extends BaseGame {
    private numbers: number[] = [];
    private readonly found = new Set<number>();
    private penaltyMs = 0;
    private target = 1;

    loadGrid(numbers: number[]): void {
        const expected = SCHULTE_LIMITS[this.config.difficulty].size;
        const total = expected * expected;
        if (numbers.length !== total) {
            throw new Error(`schulte grid needs ${total} cells`);
        }
        const sorted = [...numbers].sort((left, right) => left - right);
        for (let index = 0; index < total; index += 1) {
            if (sorted[index] !== index + 1) {
                throw new Error("schulte grid must be a permutation of 1..n");
            }
        }
        this.numbers = [...numbers];
        this.found.clear();
        this.penaltyMs = 0;
        this.target = 1;
        this.correctCount = 0;
        this.totalCount = 0;
        this.errorCount = 0;
    }

    getNumbers(): number[] {
        return [...this.numbers];
    }

    getTarget(): number {
        return this.target;
    }

    getFoundCount(): number {
        return this.found.size;
    }

    getErrorCount(): number {
        return this.errorCount;
    }

    getPenaltyMs(): number {
        return this.penaltyMs;
    }

    isFound(cell: number): boolean {
        return this.found.has(cell);
    }

    tap(cell: number): SchulteTapOutcome {
        if (
            this.numbers.length === 0 ||
            !this.running ||
            this.isSolved() ||
            this.isTimeout()
        ) {
            return "ignored";
        }
        const number = this.numbers[cell];
        if (number === undefined) return "ignored";
        if (this.found.has(cell) || number !== this.target) {
            this.errorCount += 1;
            this.totalCount += 1;
            this.penaltyMs += SCHULTE_PENALTY_MS;
            return "wrong";
        }
        this.found.add(cell);
        this.correctCount += 1;
        this.totalCount += 1;
        this.target += 1;
        return "correct";
    }

    isSolved(): boolean {
        return (
            this.numbers.length > 0 && this.found.size >= this.numbers.length
        );
    }

    getRemainingMs(): number {
        if (this.numbers.length === 0) return 0;
        const limit = SCHULTE_LIMITS[this.config.difficulty].timeLimitMs;
        return Math.max(0, limit - this.currentElapsedMs() - this.penaltyMs);
    }

    isTimeout(): boolean {
        return this.numbers.length > 0 && this.getRemainingMs() <= 0;
    }

    protected buildScoreInput(): ScoreInput {
        const limit =
            this.numbers.length === 0
                ? 1
                : SCHULTE_LIMITS[this.config.difficulty].timeLimitMs;
        const remaining = Math.max(
            0,
            limit - this.currentElapsedMs() - this.penaltyMs,
        );
        return {
            success: this.isSolved() && !this.isTimeout(),
            correctCount: this.correctCount,
            totalCount: this.totalCount,
            errorCount: this.errorCount,
            toleranceLimit: Math.max(1, this.numbers.length),
            timeRule: "timed",
            remainingTimeRatio: remaining / limit,
            averageReactionMs: 0,
            difficulty: this.config.difficulty,
        };
    }
}
