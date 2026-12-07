import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";
import {
    isStroopTruthful,
    STROOP_LIMITS,
    type StroopQuestion,
} from "./stroop-questions.ts";

export type StroopAnswerOutcome = "correct" | "wrong" | "ignored";

export class StroopGame extends BaseGame {
    private questions: StroopQuestion[] = [];
    private index = 0;
    private failed = false;
    private questionStartAt = 0;
    private reactionTotal = 0;
    private reactionCount = 0;
    private frozenRemaining: number | null = null;

    loadQuestions(questions: StroopQuestion[]): void {
        const limits = STROOP_LIMITS[this.config.difficulty];
        if (questions.length !== limits.questions) {
            throw new Error(
                `stroop needs ${limits.questions} questions, got ${questions.length}`,
            );
        }
        questions.forEach((question) => {
            [question.word, question.display, question.ask].forEach((value) => {
                if (
                    !Number.isInteger(value) ||
                    value < 0 ||
                    value >= limits.colors
                ) {
                    throw new Error("stroop question color out of range");
                }
            });
        });
        this.questions = questions.map((question) => ({ ...question }));
        this.index = 0;
        this.failed = false;
        this.reactionTotal = 0;
        this.reactionCount = 0;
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

    getQuestion(): StroopQuestion | null {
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

    answer(choice: boolean): StroopAnswerOutcome {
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
        const reaction = this.now() - this.questionStartAt;
        if (choice === isStroopTruthful(question)) {
            this.index += 1;
            this.correctCount += 1;
            this.totalCount += 1;
            this.reactionTotal += Math.max(0, reaction);
            this.reactionCount += 1;
            if (!this.isSolved()) {
                this.questionStartAt = this.now();
                this.frozenRemaining = null;
            }
            return "correct";
        }
        this.failed = true;
        this.errorCount += 1;
        this.totalCount += 1;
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
        return STROOP_LIMITS[this.config.difficulty].perQuestionMs;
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
            timeRule: "reaction",
            remainingTimeRatio: remaining / limit,
            averageReactionMs:
                this.reactionCount === 0
                    ? limit
                    : this.reactionTotal / this.reactionCount,
            difficulty: this.config.difficulty,
        };
    }
}
