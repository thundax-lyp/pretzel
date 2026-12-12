import assert from "node:assert/strict";
import { test } from "node:test";
import {
    canMove,
    findMazePath,
    generateMaze,
    MAZE_LIMITS,
} from "../assets/scripts/mini-games/maze/maze.ts";
import { MazeGame } from "../assets/scripts/mini-games/maze/maze-game.ts";
import {
    computePageScale,
    PAGE_CONTENT_WIDTH,
    PAGE_SIDE_MARGIN,
} from "../assets/scripts/ui/dialog-fit.ts";
import {
    getMazeCellPosition,
    getMazeCorridorWidth,
    MAZE_CARD_HEIGHT,
    MAZE_CARD_WIDTH,
    MAZE_CARD_Y,
    MAZE_GRID_HALF,
    MAZE_STATUS_CARD_HEIGHT,
    MAZE_STATUS_CARD_Y,
} from "../assets/scripts/ui/maze-layout.ts";

function createGame(difficulty, clock) {
    return new MazeGame({ gameId: "G10", difficulty }, () => clock.value);
}

test("G10 difficulty tables match the design", () => {
    assert.deepEqual(MAZE_LIMITS, {
        1: { size: 5, timeLimitMs: 35000 },
        2: { size: 6, timeLimitMs: 35000 },
        3: { size: 8, timeLimitMs: 45000 },
        4: { size: 9, timeLimitMs: 50000 },
        5: { size: 10, timeLimitMs: 55000 },
    });
});

test("generated mazes connect every cell", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        const size = MAZE_LIMITS[level].size;
        const maze = generateMaze(size, () => 0.37);
        let reachable = 0;
        for (let y = 0; y < size; y += 1) {
            for (let x = 0; x < size; x += 1) {
                if (findMazePath(maze, { x, y }).length > 0) reachable += 1;
            }
        }
        assert.equal(reachable, size * size);
    }
});

test("automatic solution is complete and follows open corridors", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        const maze = generateMaze(MAZE_LIMITS[level].size, () => 0.37);
        const goal = { x: maze.size - 1, y: maze.size - 1 };
        const path = findMazePath(maze);
        assert.ok(path.length > 1);
        assert.deepEqual(path[0], { x: 0, y: 0 });
        assert.deepEqual(path[path.length - 1], goal);
        const visited = new Set();
        path.forEach((cell, index) => {
            visited.add(`${cell.x},${cell.y}`);
            if (index === 0) return;
            const previous = path[index - 1];
            assert.equal(
                Math.abs(cell.x - previous.x) + Math.abs(cell.y - previous.y),
                1,
            );
            assert.equal(
                canMove(maze, previous.x, previous.y, cell.x, cell.y),
                true,
            );
        });
        assert.equal(visited.size, path.length);
    }
});

test("maze generation is deterministic", () => {
    assert.deepEqual(
        generateMaze(6, () => 0.25),
        generateMaze(6, () => 0.25),
    );
});

test("movement respects walls and adjacency", () => {
    const maze = generateMaze(5, () => 0.5);
    assert.equal(canMove(maze, 0, 0, -1, 0), false);
    assert.equal(canMove(maze, 0, 0, 0, 5), false);
    assert.equal(canMove(maze, 0, 0, 2, 0), false);
    if (maze.right[0][0]) assert.equal(canMove(maze, 0, 0, 1, 0), true);
    else assert.equal(canMove(maze, 0, 0, 1, 0), false);
});

test("walking the generated path reaches the goal", () => {
    const clock = { value: 1000 };
    const game = createGame(3, clock);
    const maze = generateMaze(MAZE_LIMITS[3].size, () => 0.42);
    game.loadMaze(maze);
    game.start();
    const path = findMazePath(maze, game.getGoal());
    assert.ok(path.length > 1);
    let outcome = "moved";
    path.slice(1).forEach((cell) => {
        clock.value += 120;
        outcome = game.moveTo(cell.x, cell.y);
    });
    assert.equal(outcome, "reached");
    assert.equal(game.isSolved(), true);
    const result = game.finish();
    assert.equal(result.success, true);
    assert.ok(result.score > 0);
});

test("blocked moves keep the position and count as slips", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const maze = generateMaze(5, () => 0.42);
    game.loadMaze(maze);
    game.start();
    const blocked = [
        { x: 0, y: 1 },
        { x: 1, y: 0 },
    ].find((cell) => !canMove(maze, 0, 0, cell.x, cell.y));
    assert.ok(blocked !== undefined);
    assert.equal(game.moveTo(blocked.x, blocked.y), "blocked");
    assert.deepEqual(game.getPosition(), { x: 0, y: 0 });
    assert.equal(game.moveTo(2, 2), "blocked");
});

test("releasing the finger resets progress to the start", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    const maze = generateMaze(5, () => 0.42);
    game.loadMaze(maze);
    game.start();
    const path = findMazePath(maze, game.getGoal());
    game.moveTo(path[1].x, path[1].y);
    assert.notDeepEqual(game.getPosition(), { x: 0, y: 0 });
    game.reset();
    assert.deepEqual(game.getPosition(), { x: 0, y: 0 });
});

test("timeout ends the round with zero score", () => {
    const clock = { value: 1000 };
    const game = createGame(1, clock);
    game.loadMaze(generateMaze(5, () => 0.42));
    game.start();
    clock.value = 1000 + MAZE_LIMITS[1].timeLimitMs + 1;
    assert.equal(game.getRemainingMs(), 0);
    assert.equal(game.moveTo(1, 0), "ignored");
    assert.equal(game.finish().score, 0);
});

test("maze payloads with the wrong size are rejected", () => {
    const game = createGame(1, { value: 0 });
    assert.throws(() => game.loadMaze(generateMaze(6, () => 0.42)));
    assert.throws(() => game.loadMaze({ size: 5, right: [], down: [] }));
});

test("maze drawings and touch targets stay inside the card at every difficulty", () => {
    for (const level of [1, 2, 3, 4, 5]) {
        const size = MAZE_LIMITS[level].size;
        const start = getMazeCellPosition(size, { x: 0, y: 0 });
        const goal = getMazeCellPosition(size, {
            x: size - 1,
            y: size - 1,
        });
        const corridorRadius = getMazeCorridorWidth(size) / 2;
        const bounds = {
            left: Math.min(
                -MAZE_GRID_HALF - corridorRadius,
                start.x - 32,
                goal.x - 37,
            ),
            right: Math.max(
                MAZE_GRID_HALF + corridorRadius,
                start.x + 32,
                goal.x + 37,
            ),
            top: Math.max(start.y + corridorRadius, start.y + 32),
            bottom: Math.min(goal.y - corridorRadius, goal.y - 36),
        };

        assert.equal((start.y + goal.y) / 2, 0);
        assert.ok(bounds.left >= -MAZE_CARD_WIDTH / 2);
        assert.ok(bounds.right <= MAZE_CARD_WIDTH / 2);
        assert.ok(bounds.top <= MAZE_CARD_HEIGHT / 2);
        assert.ok(bounds.bottom >= -MAZE_CARD_HEIGHT / 2);
    }
});

test("maze and status panels fit common viewport sizes without scrolling", () => {
    const cardBottom = MAZE_CARD_Y - MAZE_CARD_HEIGHT / 2;
    const statusTop = MAZE_STATUS_CARD_Y + MAZE_STATUS_CARD_HEIGHT / 2;
    const statusBottom = MAZE_STATUS_CARD_Y - MAZE_STATUS_CARD_HEIGHT / 2;
    assert.ok(cardBottom > statusTop);

    for (const [windowWidth, windowHeight] of [
        [320, 568],
        [375, 667],
        [390, 844],
        [414, 896],
        [472, 1024],
        [768, 1024],
        [1024, 768],
    ]) {
        const visibleHeight = 1334;
        const visibleWidth = (visibleHeight * windowWidth) / windowHeight;
        const scale = computePageScale(PAGE_CONTENT_WIDTH, visibleWidth);
        assert.ok(
            MAZE_CARD_WIDTH * scale <=
                visibleWidth - PAGE_SIDE_MARGIN * 2 + 1e-6,
        );
        assert.ok(statusBottom * scale >= -visibleHeight / 2);
        assert.ok(
            (MAZE_CARD_Y + MAZE_CARD_HEIGHT / 2) * scale < visibleHeight / 2,
        );
    }
});
