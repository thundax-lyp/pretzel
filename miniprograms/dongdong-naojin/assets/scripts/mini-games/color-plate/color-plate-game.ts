import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";
import {
    COLOR_PLATE_LIMITS,
    PLATE_STYLES,
    type ColorPlateQuestion,
} from "./color-plate.ts";

export type ColorPlateTapOutcome = "correct" | "wrong" | "ignored";

export class ColorPlateGame extends BaseGame {
    private questions: ColorPlateQuestion[] = [];
    private index = 0;
    private failed = false;
    private questionStartAt = 0;
    private frozenRemaining: number | null = null;

    loadQuestions(questions: ColorPlateQuestion[]): void {
        const expected = COLOR_PLATE_LIMITS[this.config.difficulty].questions;
        if (questions.length !== expected) {
            throw new Error(`color plate needs ${expected} questions`);
        }
        questions.forEach((question) => {
            if (
                !Number.isInteger(question.digit) ||
                question.digit < 0 ||
                question.digit > 9
            ) {
                throw new Error("color plate digit out of range");
            }
            if (question.options.length !== 4) {
                throw new Error("color plate question needs 4 options");
            }
            if (new Set(question.options).size !== 4) {
                throw new Error("color plate options must be unique");
            }
            if (!question.options.includes(question.digit)) {
                throw new Error("color plate options must contain the digit");
            }
            if (!PLATE_STYLES.includes(question.style)) {
                throw new Error("color plate style is unknown");
            }
        });
        this.questions = questions.map((question) => ({
            digit: question.digit,
            options: [...question.options],
            style: question.style,
            colors: { ...question.colors },
        }));
        this.index = 0;
        this.failed = false;
        this.correctCount = 0;
        this.totalCount = 0;
        this.errorCount = 0;
        this.frozenRemaining = null;
        this.questionStartAt = this.now();
    }

    start(): void {
        super.start();
        this.questionStartAt = this.now();
        this.frozenRemaining = null;
    }

    pause(): void {
        if (!this.running) return;
        this.frozenRemaining = this.remainingWhileRunning();
        super.pause();
    }

    resume(): void {
        if (this.running) return;
        super.resume();
        if (this.frozenRemaining !== null) {
            const limit = this.perQuestionMs();
            this.questionStartAt = this.now() - (limit - this.frozenRemaining);
            this.frozenRemaining = null;
        }
    }

    getQuestion(): ColorPlateQuestion | null {
        return this.questions[this.index] ?? null;
    }

    getQuestionCount(): number {
        return this.questions.length;
    }

    getSolvedCount(): number {
        return this.index;
    }

    isFailed(): boolean {
        return this.failed;
    }

    tapOption(index: number): ColorPlateTapOutcome {
        const question = this.questions[this.index];
        if (
            question === undefined ||
            !this.running ||
            this.failed ||
            this.isSolved() ||
            this.isTimeout()
        ) {
            return "ignored";
        }
        const option = question.options[index];
        if (option === undefined) return "ignored";
        this.totalCount += 1;
        if (option === question.digit) {
            this.index += 1;
            this.correctCount += 1;
            if (!this.isSolved()) {
                this.questionStartAt = this.now();
                this.frozenRemaining = null;
            }
            return "correct";
        }
        this.failed = true;
        this.errorCount += 1;
        return "wrong";
    }

    isSolved(): boolean {
        return this.questions.length > 0 && this.index >= this.questions.length;
    }

    getRemainingMs(): number {
        if (this.questions.length === 0 || this.isSolved()) return 0;
        if (!this.running) {
            return this.frozenRemaining ?? this.perQuestionMs();
        }
        return this.remainingWhileRunning();
    }

    isTimeout(): boolean {
        if (this.questions.length === 0 || this.isSolved()) return false;
        return this.getRemainingMs() <= 0;
    }

    private perQuestionMs(): number {
        return COLOR_PLATE_LIMITS[this.config.difficulty].perQuestionMs;
    }

    private remainingWhileRunning(): number {
        return Math.max(
            0,
            this.perQuestionMs() - (this.now() - this.questionStartAt),
        );
    }

    protected buildScoreInput(): ScoreInput {
        const limit = this.perQuestionMs();
        const remaining = Math.max(0, this.getRemainingMs());
        return {
            success: this.isSolved() && !this.failed && !this.isTimeout(),
            correctCount: this.correctCount,
            totalCount: this.totalCount,
            errorCount: this.errorCount,
            toleranceLimit: Math.max(1, this.questions.length),
            timeRule: "timed",
            remainingTimeRatio: remaining / limit,
            averageReactionMs: 0,
            difficulty: this.config.difficulty,
        };
    }
}
