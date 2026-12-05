import type { DifficultyLevel } from "../../data/game-config.ts";
import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";

export interface FindDifferenceSpot {
    id: string;
    kind: string;
    label: string;
    center: { x: number; y: number };
    hitRadius: number;
}

export interface FindDifferenceQuestion {
    id: string;
    name: string;
    diffs: FindDifferenceSpot[];
}

export const FIND_DIFFERENCE_LIMITS: Record<
    DifficultyLevel,
    { diffCount: number; timeLimitMs: number }
> = {
    1: { diffCount: 3, timeLimitMs: 70000 },
    2: { diffCount: 3, timeLimitMs: 60000 },
    3: { diffCount: 4, timeLimitMs: 60000 },
    4: { diffCount: 5, timeLimitMs: 60000 },
    5: { diffCount: 5, timeLimitMs: 50000 },
};

export class FindDifferenceGame extends BaseGame {
    private question: FindDifferenceQuestion | null = null;
    private readonly found = new Set<string>();

    loadQuestion(question: FindDifferenceQuestion): void {
        if (question.diffs.length === 0) {
            throw new Error("find-difference question needs at least one diff");
        }
        this.question = question;
        this.found.clear();
        this.correctCount = 0;
        this.totalCount = 0;
        this.errorCount = 0;
    }

    tap(x: number, y: number): boolean {
        if (!this.question || !this.running || this.isTimeout()) return false;
        for (const diff of this.question.diffs) {
            if (this.found.has(diff.id)) continue;
            if (distance(x, y, diff.center) <= diff.hitRadius) {
                this.found.add(diff.id);
                this.correctCount += 1;
                this.totalCount += 1;
                return true;
            }
        }
        for (const diff of this.question.diffs) {
            if (!this.found.has(diff.id)) continue;
            if (distance(x, y, diff.center) <= diff.hitRadius) {
                return false;
            }
        }
        this.errorCount += 1;
        this.totalCount += 1;
        return false;
    }

    isSolved(): boolean {
        return (
            this.question !== null &&
            this.found.size >= this.question.diffs.length
        );
    }

    getDiffs(): FindDifferenceSpot[] {
        return this.question === null ? [] : [...this.question.diffs];
    }

    getDiffCount(): number {
        return this.question === null ? 0 : this.question.diffs.length;
    }

    getFoundIds(): Set<string> {
        return new Set(this.found);
    }

    getFoundCount(): number {
        return this.found.size;
    }

    getRemainingMs(): number {
        if (!this.question) return 0;
        const limit =
            FIND_DIFFERENCE_LIMITS[this.config.difficulty].timeLimitMs;
        return Math.max(0, limit - this.currentElapsedMs());
    }

    isTimeout(): boolean {
        return this.question !== null && this.getRemainingMs() <= 0;
    }

    protected buildScoreInput(): ScoreInput {
        const question = this.question;
        const success =
            question !== null && this.isSolved() && !this.isTimeout();
        const limit = question
            ? FIND_DIFFERENCE_LIMITS[this.config.difficulty].timeLimitMs
            : 1;
        return {
            success,
            correctCount: this.correctCount,
            totalCount: this.totalCount,
            errorCount: this.errorCount,
            toleranceLimit: question ? question.diffs.length : 1,
            timeRule: "timed",
            remainingTimeRatio:
                Math.max(0, limit - this.currentElapsedMs()) / limit,
            averageReactionMs: 0,
            difficulty: this.config.difficulty,
        };
    }
}

function distance(
    x: number,
    y: number,
    center: { x: number; y: number },
): number {
    return Math.hypot(x - center.x, y - center.y);
}