import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";
import type { DifficultyLevel } from "../../data/game-config.ts";
import { SERIES_TERM_COUNT, type NumberSeries } from "./number-series.ts";

export type SeriesTapOutcome = "correct" | "wrong" | "ignored";

/** 难度决定本局倒计时：越难留下的时间越少。 */
export const SERIES_TIME_LIMITS: Record<DifficultyLevel, number> = {
    1: 35000,
    2: 30000,
    3: 25000,
    4: 20000,
    5: 10000,
};

/** 剩余时间进入该区间时切换为警示样式。 */
export const SERIES_TIME_WARN_MS = 10000;

export class NumberSeriesGame extends BaseGame {
    private series: NumberSeries | null = null;
    private solved = false;
    private failed = false;
    /** 作答时刻；提交后倒计时停在该值，不再继续减少。 */
    private answeredAtMs: number | null = null;

    loadSeries(series: NumberSeries): void {
        if (series.terms.length !== SERIES_TERM_COUNT) {
            throw new Error(`series needs ${SERIES_TERM_COUNT} terms`);
        }
        if (
            !series.terms.every(
                (term) => Number.isSafeInteger(term) && term >= 0,
            )
        ) {
            throw new Error("series terms must be non-negative integers");
        }
        if (!Number.isSafeInteger(series.answer) || series.answer < 0) {
            throw new Error("series answer must be a non-negative integer");
        }
        if (series.answer !== series.terms[series.terms.length - 1]) {
            throw new Error("series answer must be the last term");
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
        const visible = new Set(series.terms.slice(0, -1));
        if (series.options.some((option) => visible.has(option))) {
            throw new Error("series options must not repeat visible terms");
        }
        this.series = {
            terms: [...series.terms],
            answer: series.answer,
            options: [...series.options],
            kind: series.kind,
        };
        this.solved = false;
        this.failed = false;
        this.answeredAtMs = null;
        this.correctCount = 0;
        this.totalCount = 0;
        this.errorCount = 0;
    }

    getSeries(): NumberSeries | null {
        return this.series === null
            ? null
            : {
                  ...this.series,
                  terms: [...this.series.terms],
                  options: [...this.series.options],
              };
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
        this.answeredAtMs = this.currentElapsedMs();
        if (option === this.series.answer) {
            this.solved = true;
            this.correctCount += 1;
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

    /** 提交后固定在作答时刻，倒计时随之停止；未提交时按当前时间推进。 */
    getRemainingMs(): number {
        if (this.series === null) return 0;
        const elapsedMs = this.answeredAtMs ?? this.currentElapsedMs();
        return Math.max(0, this.timeLimitMs - elapsedMs);
    }

    isTimeout(): boolean {
        if (this.series === null) return false;
        return this.answeredAtMs === null && this.getRemainingMs() <= 0;
    }

    getTimeLimitMs(): number {
        return this.timeLimitMs;
    }

    protected buildScoreInput(): ScoreInput {
        const remaining = Math.max(0, this.getRemainingMs());
        return {
            success: this.solved && !this.isTimeout(),
            correctCount: this.correctCount,
            totalCount: this.totalCount,
            errorCount: this.errorCount,
            toleranceLimit: 1,
            // 需求把数字推理归为精确类：零错误时时间系数直接取 1。
            timeRule: "precision",
            remainingTimeRatio: remaining / this.timeLimitMs,
            averageReactionMs: this.answeredAtMs ?? this.timeLimitMs,
            difficulty: this.config.difficulty,
        };
    }

    private get timeLimitMs(): number {
        return SERIES_TIME_LIMITS[this.config.difficulty];
    }
}
