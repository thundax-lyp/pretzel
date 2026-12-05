import type { DifficultyLevel } from "../../data/game-config.ts";

export interface MazeLimits {
    size: number;
    timeLimitMs: number;
}

export const MAZE_LIMITS: Record<DifficultyLevel, MazeLimits> = {
    1: { size: 5, timeLimitMs: 35000 },
    2: { size: 6, timeLimitMs: 35000 },
    3: { size: 8, timeLimitMs: 45000 },
    4: { size: 9, timeLimitMs: 50000 },
    5: { size: 10, timeLimitMs: 55000 },
};

export interface Maze {
    size: number;
    right: boolean[][];
    down: boolean[][];
}

function createGrid(size: number): boolean[][] {
    return Array.from({ length: size }, () =>
        Array.from({ length: size }, () => false),
    );
}

export function generateMaze(
    size: number,
    random: () => number = Math.random,
): Maze {
    const safeSize = Math.max(2, Math.floor(size));
    const right = createGrid(safeSize);
    const down = createGrid(safeSize);
    const visited = createGrid(safeSize);
    const stack: { x: number; y: number }[] = [{ x: 0, y: 0 }];
    visited[0][0] = true;

    while (stack.length > 0) {
        const current = stack[stack.length - 1];
        const neighbors: { x: number; y: number }[] = [];
        if (current.x > 0 && !visited[current.y][current.x - 1]) {
            neighbors.push({ x: current.x - 1, y: current.y });
        }
        if (current.x < safeSize - 1 && !visited[current.y][current.x + 1]) {
            neighbors.push({ x: current.x + 1, y: current.y });
        }
        if (current.y > 0 && !visited[current.y - 1][current.x]) {
            neighbors.push({ x: current.x, y: current.y - 1 });
        }
        if (current.y < safeSize - 1 && !visited[current.y + 1][current.x]) {
            neighbors.push({ x: current.x, y: current.y + 1 });
        }
        if (neighbors.length === 0) {
            stack.pop();
            continue;
        }
        const next = neighbors[Math.floor(random() * neighbors.length)];
        if (next.x === current.x + 1) right[current.y][current.x] = true;
        if (next.x === current.x - 1) right[current.y][next.x] = true;
        if (next.y === current.y + 1) down[current.y][current.x] = true;
        if (next.y === current.y - 1) down[next.y][current.x] = true;
        visited[next.y][next.x] = true;
        stack.push(next);
    }

    return { size: safeSize, right, down };
}

export function canMove(
    maze: Maze,
    x: number,
    y: number,
    nextX: number,
    nextY: number,
): boolean {
    const { size, right, down } = maze;
    if (nextX < 0 || nextY < 0 || nextX >= size || nextY >= size) return false;
    if (nextX === x + 1 && nextY === y) return right[y][x];
    if (nextX === x - 1 && nextY === y) return right[y][nextX];
    if (nextY === y + 1 && nextX === x) return down[y][x];
    if (nextY === y - 1 && nextX === x) return down[nextY][x];
    return false;
}
