import assert from "node:assert/strict";
import test from "node:test";
import { solveTetrominoPuzzle } from "../packages/talebound-solver/tetromino-solver.ts";

const emptyCounts = { I: 0, O: 0, T: 0, L: 0, J: 0, S: 0, Z: 0 };
const board = {
    width: 5,
    height: 4,
    holes: [
        [1, 0],
        [1, 1],
        [1, 2],
        [3, 4],
    ],
};

test("finds an exact tiling for the 5×4 board with I×1, O×2, T×1", () => {
    const result = solveTetrominoPuzzle({
        ...board,
        counts: { ...emptyCounts, I: 1, O: 2, T: 1 },
    });
    assert.equal(result.status, "solved");
    assert.deepEqual(result.placements.map(({ shape }) => shape).sort(), [
        "I",
        "O",
        "O",
        "T",
    ]);

    const occupied = new Set(board.holes.map(String));
    for (const { shape, cells } of result.placements) {
        assert.equal(cells.length, 4);
        const rows = cells.map(([row]) => row);
        const cols = cells.map(([, col]) => col);
        const extents = [
            Math.max(...rows) - Math.min(...rows) + 1,
            Math.max(...cols) - Math.min(...cols) + 1,
        ].sort();
        assert.deepEqual(extents, { I: [1, 4], O: [2, 2], T: [2, 3] }[shape]);
        if (shape === "T") {
            assert.ok(
                cells.some(
                    ([row, col]) =>
                        cells.filter(
                            ([r, c]) =>
                                Math.abs(row - r) + Math.abs(col - c) === 1,
                        ).length === 3,
                ),
            );
        }
        for (const cell of cells) {
            const [row, col] = cell;
            assert.ok(
                row >= 0 && row < board.height && col >= 0 && col < board.width,
            );
            assert.ok(!occupied.has(String(cell)), `overlap at ${cell}`);
            occupied.add(String(cell));
        }
    }
    assert.equal(occupied.size, board.width * board.height);
});

test("exhausts the same 5×4 board with I×2, O×2 and reports no solution", () => {
    assert.deepEqual(
        solveTetrominoPuzzle({
            ...board,
            counts: { ...emptyCounts, I: 2, O: 2 },
        }),
        { status: "unsolvable" },
    );
});

test("allows rotations without treating mirrored pieces as interchangeable", () => {
    const pocket = {
        width: 3,
        height: 2,
        holes: [
            [0, 0],
            [0, 1],
        ],
    };
    assert.equal(
        solveTetrominoPuzzle({ ...pocket, counts: { ...emptyCounts, L: 1 } })
            .status,
        "solved",
    );
    assert.equal(
        solveTetrominoPuzzle({ ...pocket, counts: { ...emptyCounts, J: 1 } })
            .status,
        "unsolvable",
    );
});

test("reports a piece area mismatch separately from an exhausted search", () => {
    assert.deepEqual(
        solveTetrominoPuzzle({ ...board, counts: { ...emptyCounts, I: 3 } }),
        { status: "area-mismatch", openCells: 16, pieceCells: 12 },
    );
});
