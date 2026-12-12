import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";
import {
    ARITHMETIC_LIMITS,
    ARITHMETIC_TIME_LIMITS,
    ARITHMETIC_WRONG_PENALTY_MS,
    type ArithmeticQuestion,
} from "./arithmetic.ts";

export type ArithmeticTapOutcome = "correct" | "wrong" | "ignored";
export type ArithmeticResult = "correct" | "wrong";

export class ArithmeticGame extends BaseGame {
    private questions: ArithmeticQuestion[] = [];
    private results: ArithmeticResult[] = [];
    private index = 0;
    private penaltyMs = 0;
    private solved = false;
    /** 答完全部题目的时刻；此后倒计时停住，不再继续减少。 */
    private solvedAtMs: number | null = null;

    loadQuestions(questions: ArithmeticQuestion[]): void {
        const expected = ARITHMETIC_LIMITS[this.config.difficulty];
        if (questions.length !== expected) {
            throw new Error(`arithmetic needs ${expected} questions`);
        }
        questions.forEach((question) => {
            if (question.options.length !== 4) {
                throw new Error("arithmetic question needs 4 options");
            }
            if (new Set(question.options).size !== 4) {
                throw new Error("arithmetic options must be unique");
            }
            if (!question.options.includes(question.answer)) {
                throw new Error("arithmetic options must contain the answer");
            }
        });
        this.questions = questions.map((question) => ({
            text: question.text,
            answer: question.answer,
            options: [...question.options],
        }));
        this.results = [];
        this.index = 0;
        this.penaltyMs = 0;
        this.solved = false;
        this.solvedAtMs = null;
        this.correctCount = 0;
        this.totalCount = 0;
        this.errorCount = 0;
    }

    getQuestion(): ArithmeticQuestion | null {
        return this.questions[this.index] ?? null;
    }

    getQuestionCount(): number {
        return this.questions.length;
    }

    getAnsweredCount(): number {
        return this.results.length;
    }

    getCorrectCount(): number {
        return this.results.filter((result) => result === "correct").length;
    }

    getResults(): ArithmeticResult[] {
        return [...this.results];
    }

    getPenaltyMs(): number {
        return this.penaltyMs;
    }

    tapOption(index: number): ArithmeticTapOutcome {
        const question = this.questions[this.index];
        if (
            question === undefined ||
            !this.running ||
            this.solved ||
            this.isTimeout()
        ) {
            return "ignored";
        }
        const option = question.options[index];
        if (option === undefined) return "ignored";
        this.totalCount += 1;
        const correct = option === question.answer;
        if (correct) {
            this.correctCount += 1;
            this.results.push("correct");
        } else {
            this.errorCount += 1;
            this.penaltyMs += ARITHMETIC_WRONG_PENALTY_MS;
            this.results.push("wrong");
        }
        this.index += 1;
        if (this.index >= this.questions.length) {
            this.solved = true;
            this.solvedAtMs = this.currentElapsedMs();
        }
        return correct ? "correct" : "wrong";
    }

    isSolved(): boolean {
        return this.solved;
    }

    getTimeLimitMs(): number {
        return this.timeLimitMs;
    }

    getRemainingMs(): number {
        if (this.questions.length === 0) return 0;
        const elapsedMs = this.solvedAtMs ?? this.currentElapsedMs();
        return Math.max(0, this.timeLimitMs - elapsedMs - this.penaltyMs);
    }

    isTimeout(): boolean {
        if (this.questions.length === 0 || this.solved) return false;
        return this.getRemainingMs() <= 0;
    }

    protected buildScoreInput(): ScoreInput {
        const remaining = Math.max(0, this.getRemainingMs());
        return {
            success: this.solved && !this.isTimeout() && this.correctCount > 0,
            correctCount: this.correctCount,
            totalCount: this.totalCount,
            errorCount: this.errorCount,
            toleranceLimit: Math.max(1, this.questions.length),
            timeRule: "timed",
            remainingTimeRatio: remaining / this.timeLimitMs,
            averageReactionMs: 0,
            difficulty: this.config.difficulty,
        };
    }

    private get timeLimitMs(): number {
        return ARITHMETIC_TIME_LIMITS[this.config.difficulty];
    }
}
