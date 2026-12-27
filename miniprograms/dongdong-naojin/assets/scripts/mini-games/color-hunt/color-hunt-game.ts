import type { DifficultyLevel } from "../../data/game-config.ts";
import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";
import { buildColorHuntLayout, type ColorHuntLayout } from "./color-hunt.ts";

export interface ColorHuntLimits {
    /** 网格边长 N。 */
    gridSize: number;
    /** 目标「不同色」块数量 K。 */
    targetCount: number;
    /** 本局总限时（毫秒）。 */
    timeLimitMs: number;
}

export const COLOR_HUNT_LIMITS: Record<DifficultyLevel, ColorHuntLimits> = {
    1: { gridSize: 3, targetCount: 1, timeLimitMs: 20000 },
    2: { gridSize: 4, targetCount: 2, timeLimitMs: 25000 },
    3: { gridSize: 5, targetCount: 3, timeLimitMs: 30000 },
    4: { gridSize: 6, targetCount: 3, timeLimitMs: 35000 },
    5: { gridSize: 7, targetCount: 6, timeLimitMs: 45000 },
};

/** 误点普通块扣除的倒计时（毫秒）。 */
export const COLOR_HUNT_PENALTY_MS = 10000;

export type ColorHuntTapOutcome = "correct" | "wrong" | "ignored";

export class ColorHuntGame extends BaseGame {
    private layout: ColorHuntLayout | null = null;
    private readonly found = new Set<number>();
    private readonly wrongTapped = new Set<number>();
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

    /** 按难度生成一局网格与配色并重置状态。 */
    startNewRound(): void {
        const limits = COLOR_HUNT_LIMITS[this.config.difficulty];
        this.layout = buildColorHuntLayout(
            limits.gridSize,
            limits.targetCount,
            this.config.difficulty,
            this.random,
        );
        this.resetRound();
    }

    /**
     * 直接装载一个指定目标下标的布局（供测试注入固定目标；生产流程由 startNewRound 随机生成）。
     */
    loadTargetsForTest(targetIndices: number[]): void {
        const limits = COLOR_HUNT_LIMITS[this.config.difficulty];
        this.layout = {
            gridSize: limits.gridSize,
            targetCount: targetIndices.length,
            targetIndices: [...targetIndices].sort((a, b) => a - b),
            palette: { baseHex: "#C9A227", oddHex: "#D4AC2B" },
        };
        this.resetRound();
    }

    private resetRound(): void {
        this.found.clear();
        this.wrongTapped.clear();
        this.penaltyMs = 0;
        this.correctCount = 0;
        this.totalCount = 0;
        this.errorCount = 0;
    }

    getLayout(): ColorHuntLayout {
        if (this.layout === null) throw new Error("color-hunt not loaded");
        return this.layout;
    }

    getFoundCount(): number {
        return this.found.size;
    }

    getErrorCount(): number {
        return this.errorCount;
    }

    getPenaltyMs(): number {
        return this.penaltyMs;
    }

    isTarget(index: number): boolean {
        return this.getLayout().targetIndices.includes(index);
    }

    isFound(index: number): boolean {
        return this.found.has(index);
    }

    isWrongMarked(index: number): boolean {
        return this.wrongTapped.has(index);
    }

    /** 点击某个格子下标。 */
    tap(index: number): ColorHuntTapOutcome {
        if (
            this.layout === null ||
            !this.running ||
            this.isSolved() ||
            this.isTimeout()
        ) {
            return "ignored";
        }
        if (this.found.has(index)) return "ignored";
        this.totalCount += 1;
        if (this.isTarget(index)) {
            this.found.add(index);
            this.correctCount += 1;
            return "correct";
        }
        this.errorCount += 1;
        this.wrongTapped.add(index);
        this.penaltyMs += COLOR_HUNT_PENALTY_MS;
        return "wrong";
    }

    /** 找齐全部 K 个目标即胜利。 */
    isSolved(): boolean {
        return (
            this.layout !== null && this.found.size >= this.layout.targetCount
        );
    }

    getRemainingMs(): number {
        if (this.layout === null) return 0;
        const limit = COLOR_HUNT_LIMITS[this.config.difficulty].timeLimitMs;
        return Math.max(0, limit - this.currentElapsedMs() - this.penaltyMs);
    }

    isTimeout(): boolean {
        return this.layout !== null && this.getRemainingMs() <= 0;
    }

    protected buildScoreInput(): ScoreInput {
        const limit =
            this.layout === null
                ? 1
                : COLOR_HUNT_LIMITS[this.config.difficulty].timeLimitMs;
        const remaining = Math.max(
            0,
            limit - this.currentElapsedMs() - this.penaltyMs,
        );
        return {
            success: this.isSolved(),
            correctCount: this.correctCount,
            totalCount: this.totalCount,
            errorCount: this.errorCount,
            toleranceLimit: Math.max(1, this.totalCount),
            timeRule: "timed",
            remainingTimeRatio: remaining / limit,
            averageReactionMs: 0,
            difficulty: this.config.difficulty,
        };
    }
}
