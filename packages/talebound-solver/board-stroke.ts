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

    move(x: number, y: number, rect: BoardRect): number[] {
        let nextCol = ((x - rect.left) / rect.width) * this.columns;
        let nextRow = ((y - rect.top) / rect.height) * this.rows;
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

        const col = Math.min(
            this.columns - 1,
            Math.max(0, Math.floor(nextCol)),
        );
        const row = Math.min(this.rows - 1, Math.max(0, Math.floor(nextRow)));
        let x0 = previous ? Math.floor(previous[0]) : col;
        let y0 = previous ? Math.floor(previous[1]) : row;
        const dx = Math.abs(col - x0);
        const dy = -Math.abs(row - y0);
        const sx = x0 < col ? 1 : -1;
        const sy = y0 < row ? 1 : -1;
        let error = dx + dy;
        const added: number[] = [];
        // Fill between touch samples even when the pointer skips over cells.
        while (true) {
            const id = y0 * this.columns + x0;
            if (!this.ids.has(id)) {
                this.ids.add(id);
                added.push(id);
            }
            if (x0 === col && y0 === row) return added;

            const twice = 2 * error;
            if (twice >= dy) {
                error += dy;
                x0 += sx;
            }
            if (twice <= dx) {
                error += dx;
                y0 += sy;
            }
        }
    }
}
