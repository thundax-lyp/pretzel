import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";
import { canMove, MAZE_LIMITS, type Maze } from "./maze.ts";

export type MazeMoveOutcome = "moved" | "reached" | "blocked" | "ignored";

export class MazeGame extends BaseGame {
    private maze: Maze | null = null;
    private positionX = 0;
    private positionY = 0;
    private solved = false;

    loadMaze(maze: Maze): void {
        const expected = MAZE_LIMITS[this.config.difficulty].size;
        if (maze.size !== expected) {
            throw new Error(`maze needs size ${expected}`);
        }
        if (maze.right.length !== expected || maze.down.length !== expected) {
            throw new Error("maze grid dimensions do not match the size");
        }
        this.maze = {
            size: maze.size,
            right: maze.right.map((row) => [...row]),
            down: maze.down.map((row) => [...row]),
        };
        this.positionX = 0;
        this.positionY = 0;
        this.solved = false;
        this.correctCount = 0;
        this.totalCount = 0;
        this.errorCount = 0;
    }

    getMaze(): Maze | null {
        return this.maze === null
            ? null
            : {
                  size: this.maze.size,
                  right: this.maze.right.map((row) => [...row]),
                  down: this.maze.down.map((row) => [...row]),
              };
    }

    getPosition(): { x: number; y: number } {
        return { x: this.positionX, y: this.positionY };
    }

    getGoal(): { x: number; y: number } {
        const size = this.maze === null ? 1 : this.maze.size;
        return { x: size - 1, y: size - 1 };
    }

    reset(): void {
        this.positionX = 0;
        this.positionY = 0;
    }

    moveTo(x: number, y: number): MazeMoveOutcome {
        if (
            this.maze === null ||
            !this.running ||
            this.isSolved() ||
            this.isTimeout()
        ) {
            return "ignored";
        }
        if (x === this.positionX && y === this.positionY) return "ignored";
        if (!canMove(this.maze, this.positionX, this.positionY, x, y)) {
            this.errorCount += 1;
            this.totalCount += 1;
            return "blocked";
        }
        this.positionX = x;
        this.positionY = y;
        this.correctCount += 1;
        this.totalCount += 1;
        const goal = this.getGoal();
        if (x === goal.x && y === goal.y) {
            this.solved = true;
            return "reached";
        }
        return "moved";
    }

    isSolved(): boolean {
        return this.solved;
    }

    getRemainingMs(): number {
        if (this.maze === null) return 0;
        const limit = MAZE_LIMITS[this.config.difficulty].timeLimitMs;
        return Math.max(0, limit - this.currentElapsedMs());
    }

    isTimeout(): boolean {
        if (this.maze === null) return false;
        return this.getRemainingMs() <= 0;
    }

    protected buildScoreInput(): ScoreInput {
        const limit = MAZE_LIMITS[this.config.difficulty].timeLimitMs;
        const remaining = Math.max(0, this.getRemainingMs());
        const cells = this.maze === null ? 1 : this.maze.size * this.maze.size;
        return {
            success: this.solved && !this.isTimeout(),
            correctCount: this.correctCount,
            totalCount: Math.max(this.correctCount, this.totalCount),
            errorCount: this.errorCount,
            toleranceLimit: Math.max(1, cells),
            timeRule: "timed",
            remainingTimeRatio: remaining / limit,
            averageReactionMs: 0,
            difficulty: this.config.difficulty,
        };
    }
}
