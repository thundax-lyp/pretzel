import assert from "node:assert/strict";
import { test } from "node:test";
import {
    canMove,
    generateMaze,
    MAZE_LIMITS,
} from "../assets/scripts/mini-games/maze/maze.ts";
import { MazeGame } from "../assets/scripts/mini-games/maze/maze-game.ts";

function bfsPath(maze, goal) {
    const queue = [{ x: 0, y: 0 }];
    const previous = new Map();
    const seen = new Set(["0,0"]);
    while (queue.length > 0) {
        const current = queue.shift();
        if (current.x === goal.x && current.y === goal.y) {
            const path = [];
            let cursor = current;
            while (cursor !== undefined) {
                path.unshift(cursor);
                cursor = previous.get(`${cursor.x},${cursor.y}`);
            }
            return path;
        }
        const next = [
            { x: current.x + 1, y: current.y },
            { x: current.x - 1, y: current.y },
            { x: current.x, y: current.y + 1 },
            { x: current.x, y: current.y - 1 },
        ];
        next.forEach((candidate) => {
            const key = `${candidate.x},${candidate.y}`;
            if (!seen.has(key) && canMove(maze, current.x, current.y, candidate.x, candidate.y)) {
                seen.add(key);
                previous.set(key, current);
                queue.push(candidate);
            }
        });
    }
    return [];
}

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
                if (bfsPath(maze, { x, y }).length > 0) reachable += 1;
            }
        }
        assert.equal(reachable, size * size);
    }
});

test("maze generation is deterministic", () => {
    assert.deepEqual(generateMaze(6, () => 0.25), generateMaze(6, () => 0.25));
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
    const path = bfsPath(maze, game.getGoal());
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
    const path = bfsPath(maze, game.getGoal());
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
    assert.throws(() =>
        game.loadMaze({ size: 5, right: [], down: [] }),
    );
});
