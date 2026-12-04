export interface BoardRect {
    left: number;
    top: number;
    width: number;
    height: number;
}

export class BoardStroke {
    readonly ids = new Set<number>();
    private previous: number | undefined;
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
        this.previous = first;
    }

    move(x: number, y: number, rect: BoardRect): number[] {
        const col = Math.floor(((x - rect.left) / rect.width) * this.columns);
        const row = Math.floor(((y - rect.top) / rect.height) * this.rows);
        if (!(col >= 0 && col < this.columns && row >= 0 && row < this.rows)) {
            this.previous = undefined;
            return [];
        }

        const next = row * this.columns + col;
        const previous = this.previous ?? next;
        this.previous = next;
        let x0 = previous % this.columns;
        let y0 = Math.floor(previous / this.columns);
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
