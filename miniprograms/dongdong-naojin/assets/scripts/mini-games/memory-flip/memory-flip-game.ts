import {
    type DifficultyLevel,
} from "../../data/game-config.ts";
import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";

export interface MemoryFlipLayout {
    rows: number;
    cols: number;
    timeLimitMs: number;
}

export const MEMORY_FLIP_LAYOUTS: Record<DifficultyLevel, MemoryFlipLayout> = {
    1: { rows: 2, cols: 2, timeLimitMs: 40000 },
    2: { rows: 2, cols: 3, timeLimitMs: 45000 },
    3: { rows: 3, cols: 4, timeLimitMs: 60000 },
    4: { rows: 4, cols: 4, timeLimitMs: 75000 },
    5: { rows: 4, cols: 5, timeLimitMs: 90000 },
};

export const FLIP_BACK_DELAY_MS = 1200;

export type FlipOutcome = "ignored" | "flipped" | "matched" | "mismatch";

export class MemoryFlipGame extends BaseGame {
    private patternIds: readonly string[] = [];
    private matched = new Set<number>();
    private flipped: number[] = [];
    private matchedPairCount = 0;
    private pairCount = 0;

    loadDeck(patternIds: readonly string[]): void {
        this.patternIds = patternIds;
        this.matched = new Set();
        this.flipped = [];
        this.matchedPairCount = 0;
        this.pairCount = patternIds.length / 2;
    }

    getRemainingMs(): number {
        const limit = MEMORY_FLIP_LAYOUTS[this.config.difficulty].timeLimitMs;
        return Math.max(0, limit - this.currentElapsedMs());
    }

    isTimeout(): boolean {
        return this.getRemainingMs() <= 0;
    }

    isSolved(): boolean {
        return this.pairCount > 0 && this.matchedPairCount === this.pairCount;
    }

    getMatchedPairCount(): number {
        return this.matchedPairCount;
    }

    getPairCount(): number {
        return this.pairCount;
    }

    isFaceUp(index: number): boolean {
        return this.matched.has(index) || this.flipped.includes(index);
    }

    flip(index: number): FlipOutcome {
        if (!this.running || this.isTimeout()) return "ignored";
        if (index < 0 || index >= this.patternIds.length) return "ignored";
        if (this.matched.has(index)) return "ignored";
        if (this.flipped.includes(index)) return "ignored";
        if (this.flipped.length >= 2) return "ignored";
        this.flipped.push(index);
        if (this.flipped.length < 2) return "flipped";
        const [a, b] = this.flipped;
        this.totalCount += 1;
        if (this.patternIds[a] === this.patternIds[b]) {
            this.matched.add(a);
            this.matched.add(b);
            this.matchedPairCount += 1;
            this.correctCount += 1;
            this.flipped = [];
            return "matched";
        }
        this.errorCount += 1;
        return "mismatch";
    }

    conceal(): boolean {
        if (this.flipped.length === 0) return false;
        this.flipped = [];
        return true;
    }

    protected buildScoreInput(): ScoreInput {
        const limit = MEMORY_FLIP_LAYOUTS[this.config.difficulty].timeLimitMs;
        return {
            success:
                this.pairCount > 0 && this.isSolved() && !this.isTimeout(),
            correctCount: this.correctCount,
            totalCount: this.totalCount,
            errorCount: this.errorCount,
            toleranceLimit: this.pairCount,
            timeRule: "timed",
            remainingTimeRatio:
                Math.max(0, limit - this.currentElapsedMs()) / limit,
            averageReactionMs: 0,
            difficulty: this.config.difficulty,
        };
    }
}