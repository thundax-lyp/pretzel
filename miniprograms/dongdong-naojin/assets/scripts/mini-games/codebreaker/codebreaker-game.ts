import type { DifficultyLevel } from "../../data/game-config.ts";
import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";
import {
    CODEBREAKER_CLUE_COUNT,
    CODEBREAKER_CODE_LENGTH,
    generatePuzzle,
    type CodebreakerPuzzle,
    type PuzzleClue,
} from "./codebreaker.ts";

export { CODEBREAKER_CODE_LENGTH };
/** 操作准确度容错上限：答错次数达到该值时准确度分归零。 */
export const CODEBREAKER_TOLERANCE = 10;
/** 按【开锁】答错一次扣除的倒计时（毫秒）。 */
export const CODEBREAKER_PENALTY_MS = 10000;

export interface CodebreakerLimits {
    /** 密码位数（所有难度均为 4 位）。 */
    codeLength: number;
    /** 题目提示条数（固定 4 条）。 */
    clueCount: number;
    /** 本局限时（毫秒）。 */
    timeLimitMs: number;
}

export const CODEBREAKER_LIMITS: Record<DifficultyLevel, CodebreakerLimits> = {
    1: { codeLength: 4, clueCount: 4, timeLimitMs: 120000 },
    2: { codeLength: 4, clueCount: 4, timeLimitMs: 100000 },
    3: { codeLength: 4, clueCount: 4, timeLimitMs: 90000 },
    4: { codeLength: 4, clueCount: 4, timeLimitMs: 70000 },
    5: { codeLength: 4, clueCount: 4, timeLimitMs: 40000 },
};

export type CodebreakerSubmitOutcome =
    | "solved"
    | "wrong"
    | "incomplete"
    | "ignored";

export class CodebreakerGame extends BaseGame {
    private puzzle: CodebreakerPuzzle | null = null;
    private slots: number[] = [];
    private attempts = 0;
    private finished = false;
    private penaltyMs = 0;
    private readonly random: () => number;

    constructor(
        config: ConstructorParameters<typeof BaseGame>[0],
        timeSource?: ConstructorParameters<typeof BaseGame>[1],
        random: () => number = Math.random,
    ) {
        super(config, timeSource);
        this.random = random;
    }

    /** 生成本局破译题（4 位密码 + 4 条提示，4 条提示唯一确定密码）并重置本局状态。 */
    startNewRound(): void {
        this.attempts = 0;
        this.errorCount = 0;
        this.correctCount = 0;
        this.totalCount = 0;
        this.finished = false;
        this.loadPuzzle(generatePuzzle(this.random));
    }

    /**
     * 直接装载一道指定破译题（供测试注入固定题目；生产流程由 startNewRound 生成）。
     * 会清空密码槽、作答记录与扣时。
     */
    loadPuzzle(puzzle: CodebreakerPuzzle): void {
        if (
            puzzle.code.length !== CODEBREAKER_CODE_LENGTH ||
            puzzle.code.some((d) => !Number.isInteger(d) || d < 0 || d > 9)
        ) {
            throw new Error("codebreaker code must be 4 digits 0-9");
        }
        if (puzzle.clues.length !== CODEBREAKER_CLUE_COUNT) {
            throw new Error("codebreaker puzzle must have 4 clues");
        }
        for (const clue of puzzle.clues) {
            if (
                clue.guess.length !== CODEBREAKER_CODE_LENGTH ||
                clue.guess.some((d) => !Number.isInteger(d) || d < 0 || d > 9)
            ) {
                throw new Error("codebreaker clue guess must be 4 digits 0-9");
            }
        }
        this.puzzle = {
            code: [...puzzle.code],
            clues: puzzle.clues.map((clue) => ({
                guess: [...clue.guess],
                exact: clue.exact,
                misplaced: clue.misplaced,
            })),
        };
        this.slots = new Array<number>(CODEBREAKER_CODE_LENGTH).fill(-1);
        this.penaltyMs = 0;
    }

    getCodeLength(): number {
        return CODEBREAKER_CODE_LENGTH;
    }

    /** 已累计的答错扣时（毫秒）。 */
    getPenaltyMs(): number {
        return this.penaltyMs;
    }

    /** 本局题目区的 4 条提示（供 UI 展示）。 */
    getClues(): PuzzleClue[] {
        if (this.puzzle === null) return [];
        return this.puzzle.clues.map((clue) => ({
            guess: [...clue.guess],
            exact: clue.exact,
            misplaced: clue.misplaced,
        }));
    }

    getSlots(): number[] {
        return [...this.slots];
    }

    /** 已提交作答的次数（含答错与最终答对）。 */
    getAttempts(): number {
        return this.attempts;
    }

    /** 输入一个数字 0～9 到下一个空格。 */
    inputDigit(digit: number): void {
        if (!this.canInteract()) return;
        const safe = Math.max(0, Math.min(9, Math.floor(digit)));
        const emptyIndex = this.slots.indexOf(-1);
        if (emptyIndex === -1) return;
        this.slots[emptyIndex] = safe;
    }

    /** 退格：删除最后一个已输入的数字。 */
    backspace(): void {
        if (!this.canInteract()) return;
        for (let index = this.slots.length - 1; index >= 0; index -= 1) {
            if (this.slots[index] !== -1) {
                this.slots[index] = -1;
                return;
            }
        }
    }

    /** 清空当前密码槽。 */
    clearSlots(): void {
        this.slots = new Array<number>(CODEBREAKER_CODE_LENGTH).fill(-1);
    }

    /**
     * 提交一次作答。
     * 未满 4 位返回 incomplete；答错返回 wrong（清空密码槽、累计答错次数并扣 10 秒倒计时，
     * 可继续作答）；答对返回 solved（本局胜利）。
     */
    submitGuess(): CodebreakerSubmitOutcome {
        if (!this.canInteract() || this.puzzle === null) return "ignored";
        if (this.slots.indexOf(-1) !== -1) return "incomplete";
        const guess = [...this.slots];
        this.attempts += 1;
        this.totalCount = this.attempts;
        const solved = guess.every(
            (digit, index) => digit === this.puzzle?.code[index],
        );
        this.clearSlots();
        if (solved) {
            this.finished = true;
            this.correctCount = 1;
            return "solved";
        }
        this.errorCount += 1;
        this.penaltyMs += CODEBREAKER_PENALTY_MS;
        return "wrong";
    }

    isSolved(): boolean {
        return this.finished;
    }

    getRemainingMs(): number {
        const limit = CODEBREAKER_LIMITS[this.config.difficulty].timeLimitMs;
        return Math.max(
            0,
            limit - this.currentElapsedMs() - this.penaltyMs,
        );
    }

    isTimeout(): boolean {
        return this.getRemainingMs() <= 0;
    }

    private canInteract(): boolean {
        return this.running && !this.finished && !this.isTimeout();
    }

    protected buildScoreInput(): ScoreInput {
        const limits = CODEBREAKER_LIMITS[this.config.difficulty];
        return {
            success: this.isSolved(),
            correctCount: this.correctCount,
            totalCount: this.totalCount,
            errorCount: this.errorCount,
            toleranceLimit: CODEBREAKER_TOLERANCE,
            timeRule: "timed",
            remainingTimeRatio: this.getRemainingMs() / limits.timeLimitMs,
            averageReactionMs: 0,
            difficulty: this.config.difficulty,
        };
    }
}
