import type { MazeCell } from "../mini-games/maze/maze.ts";

export const MAZE_CARD_Y = -50;
export const MAZE_CARD_WIDTH = 662;
export const MAZE_CARD_HEIGHT = 690;
export const MAZE_GRID_HALF = 280;
export const MAZE_GRID_TOP = MAZE_GRID_HALF;
export const MAZE_STATUS_CARD_Y = -499;
export const MAZE_STATUS_CARD_WIDTH = 662;
export const MAZE_STATUS_CARD_HEIGHT = 132;

export function getMazeSpacing(size: number): number {
    return (MAZE_GRID_HALF * 2) / (size - 1);
}

export function getMazeCorridorWidth(size: number): number {
    return Math.max(18, getMazeSpacing(size) * 0.66);
}

export function getMazeCellPosition(
    size: number,
    cell: MazeCell,
): { x: number; y: number } {
    return {
        x: -MAZE_GRID_HALF + cell.x * getMazeSpacing(size),
        y: MAZE_GRID_TOP - cell.y * getMazeSpacing(size),
    };
}
