import type { Cell, Tetromino } from "./tetromino-solver.ts";
import type { SearchOutcome } from "./run-search.ts";

const pieces = [
    { shape: "I", rows: ["1111"] },
    { shape: "O", rows: ["11", "11"] },
    { shape: "T", rows: ["111", "010"] },
    { shape: "L", rows: ["10", "10", "11"] },
    { shape: "J", rows: ["01", "01", "11"] },
    { shape: "S", rows: ["011", "110"] },
    { shape: "Z", rows: ["110", "011"] },
] as const;

export const boards = [
    { name: "4 × 8 矩形", width: 8, height: 4 },
    { name: "8 × 8 十字形", width: 8, height: 8 },
] as const;

type Counts = Record<Tetromino, number>;

function emptyCounts(): Counts {
    return { I: 0, O: 0, T: 0, L: 0, J: 0, S: 0, Z: 0 };
}

export const maxSize = 12;

type Step = "board" | "pieces" | "result";
interface Board {
    width: number;
    height: number;
    holes: Cell[];
}
const colors = {
    I: "#69d6db",
    O: "#f1bd60",
    T: "#cdb1fa",
    L: "#ff9b71",
    J: "#98baff",
    S: "#a8d98b",
    Z: "#ef9eb3",
};

function preset(index: number): Board {
    const { width, height } = boards[index];
    const holes: Cell[] = [];
    if (index === 1) {
        for (const row of [0, 1, 6, 7]) {
            for (const col of [0, 1, 6, 7]) holes.push([row, col]);
        }
    }
    return { width, height, holes };
}

function describe(
    board: Board,
    counts: Counts,
    step: Step,
    outcome?: SearchOutcome,
) {
    const blocked = new Set(
        board.holes.map(([row, col]) => row * board.width + col),
    );
    const cells = Array.from(
        { length: board.height * board.width },
        (_, id) => ({
            id,
            hole: blocked.has(id),
            edges: "",
            color: "",
        }),
    );
    const open = cells.length - blocked.size;
    const validArea = open > 0 && open % 4 === 0;
    const target = validArea ? open / 4 : null;
    const selected = pieces.reduce((sum, { shape }) => sum + counts[shape], 0);
    const difference = target === null ? 0 : target - selected;
    const ready = validArea && difference === 0;
    const areaHint =
        open < 4
            ? `待填 ${open} 格 · 恢复格子或扩大棋盘，至少保留 4 格`
            : target === null
              ? `待填 ${open} 格 · 再挖 ${open % 4} 格可使面积匹配`
              : `待填 ${open} 格 · 需要 ${target} 块`;
    const countHint =
        target === null
            ? areaHint
            : `已选 ${selected} / ${target} 块 · ${difference > 0 ? `还差 ${difference} 块` : difference < 0 ? `多了 ${-difference} 块` : "数量匹配"}`;

    let hasSolution = false;
    let resultTitle = "";
    let resultHint = "";
    const isSearching = step === "result" && !outcome;
    if (isSearching) resultTitle = "正在求解…";
    if (outcome) {
        if (outcome.status === "solved") {
            hasSolution = true;
            resultTitle = "已找到摆法";
            const sides = [
                ["top", -1, 0],
                ["right", 0, 1],
                ["bottom", 1, 0],
                ["left", 0, -1],
            ] as const;
            for (const { shape, cells: placement } of outcome.placements) {
                for (const [row, col] of placement) {
                    const id = row * board.width + col;
                    cells[id] = {
                        id,
                        hole: false,
                        edges: sides
                            .filter(
                                ([, dy, dx]) =>
                                    !placement.some(
                                        ([r, c]) =>
                                            r === row + dy && c === col + dx,
                                    ),
                            )
                            .map(([side]) => `edge-${side}`)
                            .join(" "),
                        color: colors[shape],
                    };
                }
            }
        } else {
            resultTitle =
                outcome.status === "unsolvable"
                    ? "当前棋盘和拼块组合无解"
                    : outcome.status === "timeout"
                      ? "求解超时"
                      : "求解失败";
            resultHint = "可以返回调整棋子后再试。";
        }
    }
    return {
        board,
        counts,
        step,
        cells,
        areaHint,
        countHint,
        selected,
        validArea,
        ready,
        hasSolution,
        isSearching,
        resultTitle,
        resultHint,
        inventory: pieces.map(({ shape, rows }) => ({
            shape,
            count: counts[shape],
            canDecrease: counts[shape] > 0,
            canIncrease: target !== null && counts[shape] < target,
            color: colors[shape],
            pixels: rows.map((row) => [...row].map((cell) => cell === "1")),
        })),
    };
}

export type State = ReturnType<typeof describe>;
export type Action =
    | { type: "select-board"; index: number }
    | { type: "resize"; axis: "width" | "height"; delta: number }
    | { type: "paint-cells"; ids: readonly number[]; blocked: boolean }
    | { type: "change-count"; shape: Tetromino; delta: number }
    | { type: "edit-board" }
    | { type: "choose-pieces" }
    | { type: "solve" }
    | { type: "search-completed"; outcome: SearchOutcome };

export function initialState(): State {
    return describe(preset(0), emptyCounts(), "board");
}

export function update(state: State, action: Action): State {
    const { board, counts, step } = state;
    switch (action.type) {
        case "select-board":
            return step === "board" &&
                Number.isInteger(action.index) &&
                boards[action.index]
                ? describe(preset(action.index), counts, step)
                : state;
        case "resize": {
            if (step !== "board") return state;
            const value = board[action.axis] + action.delta;
            if (!Number.isInteger(value) || value < 1 || value > maxSize)
                return state;
            const next = { ...board, [action.axis]: value };
            next.holes = board.holes.filter(
                ([row, col]) => row < next.height && col < next.width,
            );
            return describe(next, counts, step);
        }
        case "paint-cells": {
            if (step !== "board") return state;
            const painted = new Set(
                action.ids.filter(
                    (id) =>
                        Number.isInteger(id) &&
                        state.cells[id] &&
                        state.cells[id].hole !== action.blocked,
                ),
            );
            if (!painted.size) return state;
            const holes: Cell[] = action.blocked
                ? [
                      ...board.holes,
                      ...Array.from(painted, (id): Cell => [
                          Math.floor(id / board.width),
                          id % board.width,
                      ]),
                  ]
                : board.holes.filter(
                      ([row, col]) => !painted.has(row * board.width + col),
                  );
            return describe({ ...board, holes }, counts, step);
        }
        case "change-count": {
            const item = state.inventory.find(
                ({ shape }) => shape === action.shape,
            );
            if (
                step !== "pieces" ||
                !item ||
                !(
                    (action.delta === 1 && item.canIncrease) ||
                    (action.delta === -1 && item.canDecrease)
                )
            )
                return state;
            return describe(
                board,
                { ...counts, [action.shape]: item.count + action.delta },
                step,
            );
        }
        case "edit-board":
            return step === "board" ? state : describe(board, counts, "board");
        case "choose-pieces":
            return step !== "pieces" && state.validArea
                ? describe(board, counts, "pieces")
                : state;
        case "search-completed":
            return state.isSearching
                ? describe(board, counts, "result", action.outcome)
                : state;
        case "solve":
            return step === "pieces" && state.ready
                ? describe(board, counts, "result")
                : state;
    }
}
