import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";
import { SERIES_TERM_COUNT, type NumberSeries } from "./number-series.ts";

export type SeriesTapOutcome = "correct" | "wrong" | "ignored";

export const SERIES_TIME_LIMIT_MS = 15000;

export class NumberSeriesGame extends BaseGame {
    private series: NumberSeries | null = null;
    private solved = false;
    private failed = false;
    private answeredElapsedMs = 0;

    loadSeries(series: NumberSeries): void {
        if (series.terms.length !== SERIES_TERM_COUNT) {
            throw new Error(`series needs ${SERIES_TERM_COUNT} terms`);
        }
        if (series.options.length !== 4) {
            throw new Error("series needs 4 options");
        }
        if (new Set(series.options).size !== 4) {
            throw new Error("series options must be unique");
        }
        if (!series.options.includes(series.answer)) {
            throw new Error("series options must contain the answer");
        }
        this.series = {
            terms: [...series.terms],
            answer: series.answer,
            options: [...series.options],
            kind: series.kind,
        };
        this.solved = false;
        this.failed = false;
        this.answeredElapsedMs = 0;
        this.correctCount = 0;
        this.totalCount = 0;
        this.errorCount = 0;
    }

    getSeries(): NumberSeries | null {
        return this.series === null
            ? null
            : { ...this.series, terms: [...this.series.terms] };
    }

    tapOption(index: number): SeriesTapOutcome {
        if (
            this.series === null ||
            !this.running ||
            this.solved ||
            this.failed ||
            this.isTimeout()
        ) {
            return "ignored";
        }
        const option = this.series.options[index];
        if (option === undefined) return "ignored";
        this.totalCount += 1;
        if (option === this.series.answer) {
            this.solved = true;
            this.correctCount += 1;
            this.answeredElapsedMs = this.currentElapsedMs();
            return "correct";
        }
        this.failed = true;
        this.errorCount += 1;
        return "wrong";
    }

    isSolved(): boolean {
        return this.solved;
    }

    isFailed(): boolean {
        return this.failed;
    }

    getRemainingMs(): number {
        if (this.series === null) return 0;
        return Math.max(0, SERIES_TIME_LIMIT_MS - this.currentElapsedMs());
    }

    isTimeout(): boolean {
        if (this.series === null) return false;
        return this.getRemainingMs() <= 0;
    }

    protected buildScoreInput(): ScoreInput {
        const remaining = Math.max(0, this.getRemainingMs());
        return {
            success: this.solved && !this.isTimeout(),
            correctCount: this.correctCount,
            totalCount: this.totalCount,
            errorCount: this.errorCount,
            toleranceLimit: 1,
            timeRule: "reaction",
            remainingTimeRatio: remaining / SERIES_TIME_LIMIT_MS,
            averageReactionMs:
                this.answeredElapsedMs > 0
                    ? this.answeredElapsedMs
                    : SERIES_TIME_LIMIT_MS,
            difficulty: this.config.difficulty,
        };
    }
}
