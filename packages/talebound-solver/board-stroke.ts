export interface BoardRect {
    left: number;
    top: number;
    width: number;
    height: number;
}

export class BoardStroke {
    readonly ids = new Set<number>();
    private previous: [col: number, row: number] | undefined;
    private readonly columns: number;
    private readonly rows: number;
    readonly blocked: boolean;

    constructor(
        columns: number,
        rows: number,
        first: number,
        blocked: boolean,
    ) {
        this.columns = columns;
        this.rows = rows;
        this.blocked = blocked;
        this.ids.add(first);
        this.previous = [
            (first % columns) + 0.5,
            Math.floor(first / columns) + 0.5,
        ];
    }

    private position(x: number, y: number, rect: BoardRect): [number, number] {
        return [
            ((x - rect.left) / rect.width) * this.columns,
            ((y - rect.top) / rect.height) * this.rows,
        ];
    }

    startAt(x: number, y: number, rect: BoardRect) {
        const [col, row] = this.position(x, y, rect);
        const previous = this.previous;
        if (
            previous &&
            Math.floor(col) === Math.floor(previous[0]) &&
            Math.floor(row) === Math.floor(previous[1])
        ) {
            this.previous = [col, row];
        }
    }

    move(x: number, y: number, rect: BoardRect): number[] {
        let [nextCol, nextRow] = this.position(x, y, rect);
        const previous = this.previous;
        if (!Number.isFinite(nextCol) || !Number.isFinite(nextRow)) {
            this.previous = undefined;
            return [];
        }

        const inside =
            nextCol >= 0 &&
            nextCol < this.columns &&
            nextRow >= 0 &&
            nextRow < this.rows;
        this.previous = inside ? [nextCol, nextRow] : undefined;
        if (!inside) {
            if (!previous) return [];
            const [fromCol, fromRow] = previous;
            const colExit =
                nextCol < 0
                    ? (0 - fromCol) / (nextCol - fromCol)
                    : nextCol >= this.columns
                      ? (this.columns - fromCol) / (nextCol - fromCol)
                      : 1;
            const rowExit =
                nextRow < 0
                    ? (0 - fromRow) / (nextRow - fromRow)
                    : nextRow >= this.rows
                      ? (this.rows - fromRow) / (nextRow - fromRow)
                      : 1;
            // Stop at the first boundary crossed, then break the stroke connection.
            const exit = Math.min(colExit, rowExit);
            nextCol = fromCol + (nextCol - fromCol) * exit;
            nextRow = fromRow + (nextRow - fromRow) * exit;
        }

        const [fromCol, fromRow] = previous ?? [nextCol, nextRow];
        let col = Math.floor(fromCol);
        let row = Math.floor(fromRow);
        const dx = nextCol - fromCol;
        const dy = nextRow - fromRow;
        const sx = Math.sign(dx);
        const sy = Math.sign(dy);
        const colInterval = sx === 0 ? Infinity : 1 / Math.abs(dx);
        const rowInterval = sy === 0 ? Infinity : 1 / Math.abs(dy);
        let colCrossing =
            sx === 0 ? Infinity : (col + (sx > 0 ? 1 : 0) - fromCol) / dx;
        let rowCrossing =
            sy === 0 ? Infinity : (row + (sy > 0 ? 1 : 0) - fromRow) / dy;
        const added: number[] = [];
        const epsilon = 1e-12;
        let entered = 0;

        while (col >= 0 && col < this.columns && row >= 0 && row < this.rows) {
            const exit = Math.min(colCrossing, rowCrossing, 1);
            const id = row * this.columns + col;
            // A corner touch alone does not paint a neighboring cell.
            if (exit - entered > epsilon && !this.ids.has(id)) {
                this.ids.add(id);
                added.push(id);
            }
            if (exit >= 1 - epsilon) break;
            if (colCrossing <= exit + epsilon) {
                col += sx;
                colCrossing += colInterval;
            }
            if (rowCrossing <= exit + epsilon) {
                row += sy;
                rowCrossing += rowInterval;
            }
            entered = exit;
        }
        return added;
    }
}
