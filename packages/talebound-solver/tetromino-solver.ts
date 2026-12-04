const shapes = {
    I: ["####"],
    O: ["##", "##"],
    T: ["###", ".#."],
    L: ["#.", "#.", "##"],
    J: [".#", ".#", "##"],
    S: [".##", "##."],
    Z: ["##.", ".##"],
} as const;

export type Tetromino = keyof typeof shapes;
export type Cell = readonly [row: number, column: number];

export interface Puzzle {
    readonly width: number;
    readonly height: number;
    readonly holes: readonly Cell[];
    readonly counts: Readonly<Record<Tetromino, number>>;
}

export interface Placement {
    readonly shape: Tetromino;
    readonly cells: readonly Cell[];
}

export type SolveResult =
    | { status: "solved"; placements: readonly Placement[] }
    | { status: "unsolvable" }
    | { status: "area-mismatch"; openCells: number; pieceCells: number };

const kinds = Object.keys(shapes) as Tetromino[];

function orientations(pattern: readonly string[]): Cell[][] {
    let cells = pattern.flatMap((row, y) =>
        Array.from(row).flatMap((value, x): Cell[] =>
            value === "#" ? [[y, x]] : [],
        ),
    );
    const unique = new Map<string, Cell[]>();
    for (let turn = 0; turn < 4; turn++) {
        const minRow = Math.min(...cells.map(([row]) => row));
        const minCol = Math.min(...cells.map(([, col]) => col));
        const normalized = cells
            .map(([row, col]): Cell => [row - minRow, col - minCol])
            .sort(([r1, c1], [r2, c2]) => r1 - r2 || c1 - c2);
        unique.set(JSON.stringify(normalized), normalized);
        cells = normalized.map(([row, col]) => [col, -row]);
    }
    return [...unique.values()];
}

interface Candidate {
    shape: Tetromino;
    indices: number[];
}

/** Coordinates are zero-based. Malformed dimensions, holes or counts throw RangeError. */
export function solveTetrominoPuzzle(puzzle: Puzzle): SolveResult {
    const steps = searchSteps(puzzle);
    let next = steps.next();
    while (!next.done) next = steps.next();
    return next.value;
}

export function* searchSteps(puzzle: Puzzle): Generator<void, SolveResult> {
    const { width, height, holes, counts } = puzzle;
    const size = width * height;
    if (
        !Number.isSafeInteger(width) ||
        !Number.isSafeInteger(height) ||
        width < 1 ||
        height < 1 ||
        !Number.isSafeInteger(size)
    ) {
        throw new RangeError("Invalid board dimensions");
    }

    const blocked = new Set<number>();
    for (const [row, col] of holes) {
        if (
            !Number.isInteger(row) ||
            !Number.isInteger(col) ||
            row < 0 ||
            row >= height ||
            col < 0 ||
            col >= width
        ) {
            throw new RangeError("Hole outside the board");
        }
        const index = row * width + col;
        if (blocked.has(index)) throw new RangeError("Duplicate hole");
        blocked.add(index);
    }

    const remaining = { ...counts };
    let pieceCells = 0;
    for (const shape of kinds) {
        const count = remaining[shape];
        if (!Number.isSafeInteger(count) || count < 0) {
            throw new RangeError(`Invalid count for ${shape}`);
        }
        pieceCells += count * 4;
    }
    if (!Number.isSafeInteger(pieceCells)) {
        throw new RangeError("Too many pieces");
    }

    const openCells = size - blocked.size;
    if (pieceCells !== openCells) {
        return { status: "area-mismatch", openCells, pieceCells };
    }

    const candidates = Array.from({ length: size }, (): Candidate[] => []);
    for (const shape of kinds) {
        if (remaining[shape] === 0) continue;
        for (const cells of orientations(shapes[shape])) {
            const maxRow = Math.max(...cells.map(([row]) => row));
            const maxCol = Math.max(...cells.map(([, col]) => col));
            for (let row = 0; row + maxRow < height; row++) {
                for (let col = 0; col + maxCol < width; col++) {
                    const indices = cells.map(
                        ([dy, dx]) => (row + dy) * width + col + dx,
                    );
                    if (indices.some((index) => blocked.has(index))) continue;

                    const candidate = { shape, indices };
                    for (const index of indices)
                        candidates[index].push(candidate);
                }
            }
        }
    }

    const occupied = new Set(blocked);
    const chosen: Candidate[] = [];

    function* search(): Generator<void, boolean> {
        yield;
        if (occupied.size === size) return true;

        // Every solution must cover this cell. Try the cell with the fewest legal placements.
        let options: Candidate[] | undefined;
        for (let index = 0; index < size; index++) {
            if (occupied.has(index)) continue;
            const available = candidates[index].filter(
                ({ shape, indices }) =>
                    remaining[shape] > 0 &&
                    indices.every((cell) => !occupied.has(cell)),
            );
            if (available.length === 0) return false;
            if (!options || available.length < options.length)
                options = available;
        }

        for (const candidate of options ?? []) {
            const { shape, indices } = candidate;
            remaining[shape]--;
            for (const index of indices) occupied.add(index);
            chosen.push(candidate);

            if (yield* search()) return true;

            chosen.pop();
            for (const index of indices) occupied.delete(index);
            remaining[shape]++;
        }
        return false;
    }

    if (!(yield* search())) return { status: "unsolvable" };
    return {
        status: "solved",
        placements: chosen.map(({ shape, indices }) => ({
            shape,
            cells: indices.map((index) => [
                Math.floor(index / width),
                index % width,
            ]),
        })),
    };
}
