import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";
import {
    WORD_LIMITS,
    WORD_RECALL_BUDGET_MS,
    type WordSet,
} from "./word-set.ts";

export type WordSubmitOutcome = "correct" | "wrong" | "ignored";

export class WordRecallGame extends BaseGame {
    private set: WordSet | null = null;
    private recallStartedAtMs: number | null = null;
    private solved = false;
    private failed = false;

    loadWords(set: WordSet): void {
        const limits = WORD_LIMITS[this.config.difficulty];
        if (set.words.length !== limits.words) {
            throw new Error(`word recall needs ${limits.words} words`);
        }
        if (new Set(set.words).size !== set.words.length) {
            throw new Error("word recall target words must be unique");
        }
        if (set.options.length !== limits.options) {
            throw new Error(`word recall needs ${limits.options} options`);
        }
        if (new Set(set.options).size !== set.options.length) {
            throw new Error("word recall options must be unique");
        }
        set.words.forEach((word) => {
            if (!set.options.includes(word)) {
                throw new Error(
                    "word recall options must contain every target word",
                );
            }
        });
        this.set = { words: [...set.words], options: [...set.options] };
        this.recallStartedAtMs = null;
        this.solved = false;
        this.failed = false;
        this.correctCount = 0;
        this.totalCount = 0;
        this.errorCount = 0;
    }

    getWords(): string[] {
        return this.set === null ? [] : [...this.set.words];
    }

    getOptions(): string[] {
        return this.set === null ? [] : [...this.set.options];
    }

    getWordCount(): number {
        return this.set === null ? 0 : this.set.words.length;
    }

    getMemorizeMs(): number {
        return WORD_LIMITS[this.config.difficulty].memorizeMs;
    }

    getTimeLimitMs(): number {
        return WORD_RECALL_BUDGET_MS;
    }

    beginRecall(): void {
        if (this.set === null) throw new Error("word recall set is not loaded");
        if (this.recallStartedAtMs === null) {
            this.recallStartedAtMs = this.currentElapsedMs();
        }
    }

    isMemorizing(): boolean {
        return this.set !== null && this.recallStartedAtMs === null;
    }

    submit(selected: string[]): WordSubmitOutcome {
        if (
            this.set === null ||
            !this.running ||
            this.solved ||
            this.failed ||
            this.isMemorizing() ||
            this.isTimeout()
        ) {
            return "ignored";
        }
        this.totalCount += 1;
        const chosen = new Set(selected);
        const target = new Set(this.set.words);
        if (
            selected.length !== target.size ||
            chosen.size !== selected.length
        ) {
            this.failed = true;
            this.errorCount += 1;
            return "wrong";
        }
        for (const word of chosen) {
            if (!target.has(word)) {
                this.failed = true;
                this.errorCount += 1;
                return "wrong";
            }
        }
        this.solved = true;
        this.correctCount += 1;
        return "correct";
    }

    isSolved(): boolean {
        return this.solved;
    }

    isFailed(): boolean {
        return this.failed;
    }

    getRemainingMs(): number {
        if (this.set === null) return 0;
        if (this.recallStartedAtMs === null) return WORD_RECALL_BUDGET_MS;
        const recallElapsedMs =
            this.currentElapsedMs() - this.recallStartedAtMs;
        return Math.max(0, WORD_RECALL_BUDGET_MS - recallElapsedMs);
    }

    isTimeout(): boolean {
        return (
            this.set !== null &&
            this.recallStartedAtMs !== null &&
            this.getRemainingMs() <= 0
        );
    }

    protected buildScoreInput(): ScoreInput {
        const remaining = Math.max(0, this.getRemainingMs());
        return {
            success: this.solved && !this.isTimeout(),
            correctCount: this.correctCount,
            totalCount: this.totalCount,
            errorCount: this.errorCount,
            toleranceLimit: 1,
            timeRule: "timed",
            remainingTimeRatio: remaining / WORD_RECALL_BUDGET_MS,
            averageReactionMs: 0,
            difficulty: this.config.difficulty,
        };
    }
}
