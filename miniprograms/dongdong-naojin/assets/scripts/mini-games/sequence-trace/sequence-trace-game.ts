import type { DifficultyLevel } from "../../data/game-config.ts";
import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";

export type SequenceTapOutcome = "correct" | "wrong" | "ignored";

export const SEQUENCE_GRID_SIZE = 9;

export interface SequenceTraceLimits {
    steps: number;
    highlightMs: number;
    timeLimitMs: number;
}

export const SEQUENCE_TRACE_LIMITS: Record<
    DifficultyLevel,
    SequenceTraceLimits
> = {
    1: { steps: 3, highlightMs: 1000, timeLimitMs: 53000 },
    2: { steps: 4, highlightMs: 900, timeLimitMs: 53600 },
    3: { steps: 5, highlightMs: 800, timeLimitMs: 54000 },
    4: { steps: 6, highlightMs: 700, timeLimitMs: 53200 },
    5: { steps: 8, highlightMs: 600, timeLimitMs: 54000 },
};

export class SequenceTraceGame extends BaseGame {
    private sequence: number[] = [];
    private cursor = 0;
    private presenting = true;
    private failed = false;

    loadSequence(sequence: number[]): void {
        const limits = SEQUENCE_TRACE_LIMITS[this.config.difficulty];
        if (sequence.length !== limits.steps) {
            throw new Error(
                `sequence needs ${limits.steps} steps, got ${sequence.length}`,
            );
        }
        const invalid = sequence.some(
            (cell) =>
                !Number.isInteger(cell) ||
                cell < 0 ||
                cell >= SEQUENCE_GRID_SIZE,
        );
        if (invalid) {
            throw new Error("sequence contains an out of range cell");
        }
        this.sequence = [...sequence];
        this.cursor = 0;
        this.presenting = true;
        this.failed = false;
        this.correctCount = 0;
        this.totalCount = 0;
        this.errorCount = 0;
    }

    getDisplaySequence(): number[] {
        return [...this.sequence];
    }

    getCursor(): number {
        return this.cursor;
    }

    getSteps(): number {
        return this.sequence.length;
    }

    getHighlightMs(): number {
        return SEQUENCE_TRACE_LIMITS[this.config.difficulty].highlightMs;
    }

    isPresenting(): boolean {
        return this.presenting;
    }

    /** 演示与作答都只在 running 时推进；设置弹窗暂停本局时用它冻结演示。 */
    isRunning(): boolean {
        return this.running;
    }

    isFailed(): boolean {
        return this.failed;
    }

    beginInput(): void {
        this.presenting = false;
    }

    tap(cell: number): SequenceTapOutcome {
        if (
            !this.running ||
            this.presenting ||
            this.failed ||
            this.isSolved() ||
            this.isTimeout()
        ) {
            return "ignored";
        }
        if (cell === this.sequence[this.cursor]) {
            this.cursor += 1;
            this.correctCount += 1;
            this.totalCount += 1;
            return "correct";
        }
        this.errorCount += 1;
        this.totalCount += 1;
        this.failed = true;
        return "wrong";
    }

    isSolved(): boolean {
        return this.sequence.length > 0 && this.cursor >= this.sequence.length;
    }

    getRemainingMs(): number {
        if (this.sequence.length === 0) return 0;
        const limit = SEQUENCE_TRACE_LIMITS[this.config.difficulty].timeLimitMs;
        return Math.max(0, limit - this.currentElapsedMs());
    }

    isTimeout(): boolean {
        return this.sequence.length > 0 && this.getRemainingMs() <= 0;
    }

    protected buildScoreInput(): ScoreInput {
        const limit =
            this.sequence.length === 0
                ? 1
                : SEQUENCE_TRACE_LIMITS[this.config.difficulty].timeLimitMs;
        const remaining = Math.max(0, limit - this.currentElapsedMs());
        return {
            success: this.isSolved() && !this.failed && !this.isTimeout(),
            correctCount: this.correctCount,
            totalCount: this.totalCount,
            errorCount: this.errorCount,
            toleranceLimit: Math.max(1, this.sequence.length),
            timeRule: "precision",
            remainingTimeRatio: remaining / limit,
            averageReactionMs: 0,
            difficulty: this.config.difficulty,
        };
    }
}
