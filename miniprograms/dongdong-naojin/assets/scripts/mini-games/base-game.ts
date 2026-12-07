import type {
    GameConfig,
    GameResult,
    IBrainGame,
} from "../data/game-config.ts";
import { ScoreManager, type ScoreInput } from "../game/score-manager.ts";

export abstract class BaseGame implements IBrainGame {
    protected config: GameConfig;
    protected elapsedMs = 0;
    protected correctCount = 0;
    protected totalCount = 0;
    protected errorCount = 0;
    protected running = false;
    private startMark = 0;
    private readonly timeSource: () => number;

    constructor(config: GameConfig, timeSource: () => number = Date.now) {
        this.config = config;
        this.timeSource = timeSource;
    }

    init(config: GameConfig): void {
        this.config = config;
    }

    start(): void {
        this.running = true;
        this.startMark = this.now();
    }

    pause(): void {
        if (!this.running) return;
        this.running = false;
        this.elapsedMs += this.now() - this.startMark;
    }

    protected now(): number {
        return this.timeSource();
    }

    protected currentElapsedMs(): number {
        return this.running
            ? this.elapsedMs + (this.now() - this.startMark)
            : this.elapsedMs;
    }

    resume(): void {
        if (this.running) return;
        this.running = true;
        this.startMark = this.now();
    }

    finish(): GameResult {
        this.pause();
        const input = this.buildScoreInput();
        const score = ScoreManager.compute(input);
        return {
            gameId: this.config.gameId,
            difficulty: this.config.difficulty,
            success: input.success,
            score,
            duration: this.elapsedMs,
            correctCount: input.correctCount,
            totalCount: input.totalCount,
            errorCount: input.errorCount,
        };
    }

    getScore(): number {
        return ScoreManager.compute(this.buildScoreInput());
    }

    destroy(): void {
        this.running = false;
    }

    protected abstract buildScoreInput(): ScoreInput;
}
