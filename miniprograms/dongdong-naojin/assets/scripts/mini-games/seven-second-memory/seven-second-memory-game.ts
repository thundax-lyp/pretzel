import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";
import type { SevenSecondMemoryQuestion } from "./question-bank.ts";
import {
    SEVEN_SECOND_MEMORY_COUNTDOWN_MS,
    SEVEN_SECOND_MEMORY_FEEDBACK_MS,
    SEVEN_SECOND_MEMORY_LIMITS,
    SEVEN_SECOND_MEMORY_PREVIEW_MS,
    type SevenSecondMemoryRound,
} from "./round.ts";

export type SevenSecondMemoryPhase =
    "idle" | "countdown" | "preview" | "question" | "feedback" | "complete";

export type SevenSecondMemoryAnswer = "correct" | "wrong" | "ignored";
export type SevenSecondMemoryQuestionResult =
    "correct" | "wrong" | "timeout" | null;

export class SevenSecondMemoryGame extends BaseGame {
    private round: SevenSecondMemoryRound | null = null;
    private phase: SevenSecondMemoryPhase = "idle";
    private phaseStartedAtMs = 0;
    private answerStartedAtMs = 0;
    private questionIndex = 0;
    private questionResult: SevenSecondMemoryQuestionResult = null;
    private hasStarted = false;
    private destroyed = false;

    loadRound(round: SevenSecondMemoryRound): void {
        if (round.questions.length !== 5) {
            throw new Error("seven-second memory needs exactly five questions");
        }
        if (
            new Set(round.questions.map((question) => question.id)).size !== 5
        ) {
            throw new Error("seven-second memory question ids must be unique");
        }
        round.questions.forEach((question, index) => {
            if (question.level !== index + 1) {
                throw new Error(
                    "seven-second memory questions must be ordered",
                );
            }
            if (
                question.options.length !== 4 ||
                new Set(question.options).size !== 4
            ) {
                throw new Error(
                    "seven-second memory questions need four unique options",
                );
            }
            if (!question.options.includes(question.answer)) {
                throw new Error(
                    "seven-second memory options must contain the answer",
                );
            }
        });
        this.round = {
            imageId: round.imageId,
            resource: round.resource,
            questions: round.questions.map((question) => ({
                ...question,
                options: [...question.options],
            })),
        };
        this.phase = "idle";
        this.phaseStartedAtMs = 0;
        this.answerStartedAtMs = 0;
        this.questionIndex = 0;
        this.questionResult = null;
        this.hasStarted = false;
        this.destroyed = false;
        this.elapsedMs = 0;
        this.correctCount = 0;
        this.totalCount = 0;
        this.errorCount = 0;
    }

    start(): void {
        if (this.round === null) {
            throw new Error("seven-second memory round is not loaded");
        }
        if (this.hasStarted) return;
        this.hasStarted = true;
        this.destroyed = false;
        this.phase = "countdown";
        this.phaseStartedAtMs = 0;
        super.start();
    }

    resume(): void {
        if (
            !this.hasStarted ||
            this.destroyed ||
            this.phase === "complete" ||
            this.running
        ) {
            return;
        }
        super.resume();
    }

    update(): void {
        this.syncPhase();
    }

    getPhase(): SevenSecondMemoryPhase {
        return this.phase;
    }

    getPhaseLimitMs(): number {
        if (this.phase === "countdown") {
            return SEVEN_SECOND_MEMORY_COUNTDOWN_MS;
        }
        if (this.phase === "preview") {
            return SEVEN_SECOND_MEMORY_PREVIEW_MS;
        }
        if (this.phase === "question" || this.phase === "feedback") {
            // 答题与反馈共用本局总时长，进度条以总时长为分母。
            return this.timeLimitMs;
        }
        return 0;
    }

    getQuestion(): SevenSecondMemoryQuestion | null {
        const question = this.round?.questions[this.questionIndex];
        return question === undefined
            ? null
            : { ...question, options: [...question.options] };
    }

    getQuestionIndex(): number {
        return this.questionIndex;
    }

    getQuestionResult(): SevenSecondMemoryQuestionResult {
        return this.questionResult;
    }

    answer(choice: string): SevenSecondMemoryAnswer {
        this.syncPhase();
        const question = this.round?.questions[this.questionIndex];
        if (
            !this.running ||
            this.destroyed ||
            this.phase !== "question" ||
            question === undefined
        ) {
            return "ignored";
        }
        const correct = choice === question.answer;
        this.totalCount += 1;
        if (correct) {
            this.correctCount += 1;
            this.questionResult = "correct";
        } else {
            this.errorCount += 1;
            this.questionResult = "wrong";
        }
        this.phase = "feedback";
        this.phaseStartedAtMs = this.currentElapsedMs();
        return correct ? "correct" : "wrong";
    }

    getRemainingMs(): number {
        if (this.destroyed) return 0;
        this.syncPhase();
        if (this.phase === "idle" || this.phase === "complete") return 0;
        if (this.phase === "countdown" || this.phase === "preview") {
            return Math.max(
                0,
                this.getPhaseLimitMs() -
                    (this.currentElapsedMs() - this.phaseStartedAtMs),
            );
        }
        return Math.max(0, this.timeLimitMs - this.answerElapsedMs());
    }

    destroy(): void {
        this.destroyed = true;
        super.destroy();
    }

    private get timeLimitMs(): number {
        return SEVEN_SECOND_MEMORY_LIMITS[this.config.difficulty].timeLimitMs;
    }

    private answerElapsedMs(): number {
        return this.currentElapsedMs() - this.answerStartedAtMs;
    }

    /** 答题阶段剩余总时长占比；未进入答题或已结束时为 0。 */
    private answerTimeLeftRatio(): number {
        if (this.phase !== "question" && this.phase !== "feedback") return 0;
        return Math.min(
            1,
            Math.max(
                0,
                (this.timeLimitMs - this.answerElapsedMs()) / this.timeLimitMs,
            ),
        );
    }

    private recordTimeout(): void {
        this.totalCount += 1;
        this.errorCount += 1;
        this.questionResult = "timeout";
    }

    private syncPhase(): void {
        if (!this.running || this.destroyed) return;
        let transitioning = true;
        while (transitioning) {
            transitioning = false;
            if (this.phase === "idle" || this.phase === "complete") return;
            const phaseElapsedMs =
                this.currentElapsedMs() - this.phaseStartedAtMs;
            if (this.phase === "countdown") {
                if (phaseElapsedMs >= SEVEN_SECOND_MEMORY_COUNTDOWN_MS) {
                    this.phaseStartedAtMs += SEVEN_SECOND_MEMORY_COUNTDOWN_MS;
                    this.phase = "preview";
                    transitioning = true;
                }
                continue;
            }
            if (this.phase === "preview") {
                if (phaseElapsedMs >= SEVEN_SECOND_MEMORY_PREVIEW_MS) {
                    this.phaseStartedAtMs += SEVEN_SECOND_MEMORY_PREVIEW_MS;
                    this.answerStartedAtMs = this.phaseStartedAtMs;
                    this.phase = "question";
                    transitioning = true;
                }
                continue;
            }
            // question 与 feedback 共用本局答题总时长，跨题与反馈都不重置。
            if (this.answerElapsedMs() >= this.timeLimitMs) {
                if (this.phase === "question") this.recordTimeout();
                this.phase = "complete";
                return;
            }
            if (
                this.phase === "feedback" &&
                phaseElapsedMs >= SEVEN_SECOND_MEMORY_FEEDBACK_MS
            ) {
                this.phaseStartedAtMs += SEVEN_SECOND_MEMORY_FEEDBACK_MS;
                if (this.questionIndex === 4) {
                    this.phase = "complete";
                } else {
                    this.questionIndex += 1;
                    this.questionResult = null;
                    this.phase = "question";
                    transitioning = true;
                }
            }
        }
    }

    protected buildScoreInput(): ScoreInput {
        const success =
            this.phase === "complete" &&
            this.correctCount === 5 &&
            this.errorCount === 0;
        return {
            success,
            correctCount: this.correctCount,
            totalCount: this.totalCount,
            errorCount: this.errorCount,
            toleranceLimit: 5,
            timeRule: "precision",
            remainingTimeRatio: this.answerTimeLeftRatio(),
            averageReactionMs: 0,
            difficulty: this.config.difficulty,
        };
    }
}
