import type { DifficultyLevel } from "../../data/game-config.ts";
import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";

export type ReactionRecordOutcome = "round" | "done" | "ignored";

export const REACTION_ROUNDS = 3;
export const REACTION_TIME_LIMIT_MS = 60000;
export const REACTION_TIME_PENALTY_MS = 10000;

export const REACTION_THRESHOLDS: Record<DifficultyLevel, number> = {
    1: 1200,
    2: 1000,
    3: 850,
    4: 750,
    5: 600,
};

export class ReactionGame extends BaseGame {
    private reactions: number[] = [];
    private retries = 0;
    private timePenaltyMs = 0;

    start(): void {
        this.reactions = [];
        this.retries = 0;
        this.timePenaltyMs = 0;
        this.correctCount = 0;
        this.totalCount = 0;
        this.errorCount = 0;
        super.start();
    }

    recordReaction(elapsedMs: number): ReactionRecordOutcome {
        if (
            !this.running ||
            this.isSolved() ||
            this.isTimeout() ||
            !Number.isFinite(elapsedMs) ||
            elapsedMs < 0
        ) {
            return "ignored";
        }
        this.reactions.push(Math.round(elapsedMs));
        this.correctCount = this.reactions.length;
        this.totalCount = this.reactions.length;
        return this.isSolved() ? "done" : "round";
    }

    earlyTap(): void {
        if (!this.running) return;
        this.retries += 1;
    }

    /** 非绿色可点击状态下的点击惩罚：直接扣除倒计时，返回扣减后的剩余毫秒数。 */
    applyTimePenalty(
        penaltyMs: number = REACTION_TIME_PENALTY_MS,
    ): number | null {
        if (!this.running || this.isSolved() || this.isTimeout()) return null;
        if (!Number.isFinite(penaltyMs) || penaltyMs <= 0) return null;
        this.timePenaltyMs += penaltyMs;
        return this.getRemainingMs();
    }

    getRetries(): number {
        return this.retries;
    }

    getReactions(): number[] {
        return [...this.reactions];
    }

    getRoundIndex(): number {
        return Math.min(REACTION_ROUNDS, this.reactions.length + 1);
    }

    getAverageMs(): number {
        if (this.reactions.length === 0) return this.getThresholdMs();
        const sum = this.reactions.reduce((total, value) => total + value, 0);
        return Math.round(sum / this.reactions.length);
    }

    getThresholdMs(): number {
        return REACTION_THRESHOLDS[this.config.difficulty];
    }

    hasFakeMove(): boolean {
        return this.config.difficulty === 5;
    }

    isSolved(): boolean {
        return this.reactions.length >= REACTION_ROUNDS;
    }

    getRemainingMs(): number {
        return Math.max(
            0,
            REACTION_TIME_LIMIT_MS -
                this.currentElapsedMs() -
                this.timePenaltyMs,
        );
    }

    isTimeout(): boolean {
        return this.getRemainingMs() <= 0;
    }

    protected buildScoreInput(): ScoreInput {
        const remaining = Math.max(0, this.getRemainingMs());
        return {
            success:
                this.isSolved() &&
                !this.isTimeout() &&
                this.getAverageMs() < this.getThresholdMs(),
            correctCount: this.correctCount,
            totalCount: REACTION_ROUNDS,
            errorCount: this.errorCount,
            toleranceLimit: REACTION_ROUNDS,
            timeRule: "reaction",
            remainingTimeRatio: remaining / REACTION_TIME_LIMIT_MS,
            averageReactionMs:
                this.reactions.length === 0 ? 0 : this.getAverageMs(),
            difficulty: this.config.difficulty,
        };
    }
}
