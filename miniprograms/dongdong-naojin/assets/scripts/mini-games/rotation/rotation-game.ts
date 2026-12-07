import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";
import {
    DIRECTIONS,
    rotateDirection,
    ROTATION_DEGREES,
    ROTATION_LIMITS,
    type Direction,
    type RotationQuestion,
} from "./rotation-questions.ts";

export type RotationAnswerOutcome = "correct" | "wrong" | "ignored";

export class RotationGame extends BaseGame {
    private questions: RotationQuestion[] = [];
    private index = 0;
    private failed = false;
    private questionStartAt = 0;
    private frozenRemaining: number | null = null;

    loadQuestions(questions: RotationQuestion[]): void {
        const limits = ROTATION_LIMITS[this.config.difficulty];
        if (questions.length !== limits.questions) {
            throw new Error(
                `rotation needs ${limits.questions} questions, got ${questions.length}`,
            );
        }
        questions.forEach((question) => {
            if (!DIRECTIONS.includes(question.start)) {
                throw new Error("rotation start direction out of range");
            }
            if (question.turn !== "cw" && question.turn !== "ccw") {
                throw new Error("rotation turn must be cw or ccw");
            }
            if (!ROTATION_DEGREES.includes(question.degrees)) {
                throw new Error("rotation degrees out of range");
            }
            if (new Set(question.options).size !== DIRECTIONS.length) {
                throw new Error(
                    "rotation options must contain four directions",
                );
            }
            question.options.forEach((option) => {
                if (!DIRECTIONS.includes(option)) {
                    throw new Error("rotation option out of range");
                }
            });
            if (
                question.answer !==
                rotateDirection(question.start, question.turn, question.degrees)
            ) {
                throw new Error(
                    "rotation answer does not match the instruction",
                );
            }
            if (!question.options.includes(question.answer)) {
                throw new Error("rotation options must contain the answer");
            }
        });
        this.questions = questions.map((question) => ({
            ...question,
            options: [...question.options],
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

    getQuestion(): RotationQuestion | null {
        return this.questions[this.index] ?? null;
    }

    getQuestionCount(): number {
        return this.questions.length;
    }

    getCorrectCount(): number {
        return this.index;
    }

    isFailed(): boolean {
        return this.failed;
    }

    answer(choice: Direction): RotationAnswerOutcome {
        if (
            this.questions.length === 0 ||
            !this.running ||
            this.failed ||
            this.isSolved() ||
            this.isTimeout()
        ) {
            return "ignored";
        }
        const question = this.questions[this.index];
        this.totalCount += 1;
        if (choice === question.answer) {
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
        return ROTATION_LIMITS[this.config.difficulty].perQuestionMs;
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
            timeRule: "precision",
            remainingTimeRatio: remaining / limit,
            averageReactionMs: 0,
            difficulty: this.config.difficulty,
        };
    }
}
