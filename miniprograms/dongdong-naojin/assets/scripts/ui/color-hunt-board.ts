import {
    Color,
    Graphics,
    Label,
    Node,
    Vec3,
    tween,
} from "cc";
import { addLabel, addNode, addPressFeedback, WHITE } from "./ui-builder.ts";
import { ColorHuntGame } from "../mini-games/color-hunt/color-hunt-game.ts";

const GRID_TOP_Y = 180;
const GRID_WIDTH = 600;
const GRID_GAP = 12;
const STATUS_Y = 240;

const MUTED = new Color().fromHEX("#8C7A64");
const WRONG_BORDER = new Color().fromHEX("#E25B4A");
const FOUND_BORDER = new Color().fromHEX("#3E7A55");
const CHECK_GREEN = new Color().fromHEX("#4C9A5F");

interface CellRef {
    index: number;
    node: Node;
    graphics: Graphics;
    baseX: number;
    baseY: number;
    size: number;
}

export interface ColorHuntBoardCallbacks {
    onSolved: () => void;
    onPenalty: () => void;
}

export class ColorHuntBoard {
    private readonly game: ColorHuntGame;
    private readonly callbacks: ColorHuntBoardCallbacks;
    private readonly cells: CellRef[] = [];
    private foundLabel: Label | null = null;
    private disposed = false;

    constructor(
        parent: Node,
        game: ColorHuntGame,
        callbacks: ColorHuntBoardCallbacks,
    ) {
        this.game = game;
        this.callbacks = callbacks;
        this.build(parent);
    }

    dispose(): void {
        this.disposed = true;
    }

    private build(parent: Node): void {
        const layout = this.game.getLayout();
        const size = layout.gridSize;
        const cellSize = (GRID_WIDTH - GRID_GAP * (size - 1)) / size;
        const half = GRID_WIDTH / 2;
        const startY = GRID_TOP_Y - cellSize / 2;

        this.foundLabel = addLabel(
            parent,
            `已找出 0 / ${layout.targetCount}`,
            32,
            MUTED,
            0,
            STATUS_Y,
            { width: 500 },
        );

        const baseColor = new Color().fromHEX(layout.palette.baseHex);
        const oddColor = new Color().fromHEX(layout.palette.oddHex);

        for (let index = 0; index < size * size; index += 1) {
            const row = Math.floor(index / size);
            const col = index % size;
            const x = -half + cellSize / 2 + col * (cellSize + GRID_GAP);
            const y = startY - row * (cellSize + GRID_GAP);
            const node = addNode(
                parent,
                `cell-${index}`,
                cellSize,
                cellSize,
                x,
                y,
            );
            const graphics = node.addComponent(Graphics);
            const isOdd = layout.targetIndices.includes(index);
            this.cells.push({
                index,
                node,
                graphics,
                baseX: x,
                baseY: y,
                size: cellSize,
            });
            this.paintCell(index, isOdd ? oddColor : baseColor, false);
            addPressFeedback(node, () => this.handleTap(index));
        }
        this.updateStatus();
    }

    private handleTap(index: number): void {
        if (this.disposed) return;
        const outcome = this.game.tap(index);
        if (outcome === "ignored") return;
        if (outcome === "correct") {
            this.markFound(index);
            this.updateStatus();
            if (this.game.isSolved()) this.callbacks.onSolved();
            return;
        }
        // 误点：抖动 + 扣秒反馈。
        this.shake(index);
        this.callbacks.onPenalty();
    }

    private paintCell(index: number, fill: Color, found: boolean): void {
        const cell = this.cells[index];
        if (cell === undefined) return;
        const half = cell.size / 2;
        cell.graphics.clear();
        cell.graphics.fillColor = fill;
        cell.graphics.strokeColor = found
            ? FOUND_BORDER
            : this.game.isWrongMarked(index)
                ? WRONG_BORDER
                : new Color(fill.r, fill.g, fill.b, 0);
        cell.graphics.lineWidth = found ? 5 : 4;
        cell.graphics.roundRect(-half, -half, cell.size, cell.size, 18);
        cell.graphics.fill();
        cell.graphics.stroke();
        if (found) this.drawBadge(cell, half);
    }

    private markFound(index: number): void {
        const cell = this.cells[index];
        if (cell === undefined) return;
        // 已找出色块保持原色，仅加绿色打勾边框。
        this.paintCell(index, this.cellColor(index), true);
    }

    private cellColor(index: number): Color {
        const layout = this.game.getLayout();
        const isOdd = layout.targetIndices.includes(index);
        return new Color().fromHEX(
            isOdd ? layout.palette.oddHex : layout.palette.baseHex,
        );
    }

    private drawBadge(cell: CellRef, half: number): void {
        const radius = Math.max(8, half * 0.5);
        cell.graphics.fillColor = CHECK_GREEN;
        cell.graphics.circle(0, 0, radius);
        cell.graphics.fill();
        cell.graphics.strokeColor = WHITE;
        cell.graphics.lineWidth = 4;
        cell.graphics.lineCap = Graphics.LineCap.ROUND;
        cell.graphics.moveTo(-radius * 0.5, 0);
        cell.graphics.lineTo(-radius * 0.1, -radius * 0.55);
        cell.graphics.lineTo(radius * 0.65, radius * 0.4);
        cell.graphics.stroke();
    }

    private updateStatus(): void {
        if (this.foundLabel !== null) {
            this.foundLabel.string =
                `已找出 ${this.game.getFoundCount()} / ${this.game.getLayout().targetCount}`;
        }
    }

    private shake(index: number): void {
        const cell = this.cells[index];
        if (cell === undefined) return;
        tween(cell.node)
            .to(0.05, { position: new Vec3(cell.baseX + 6, cell.baseY, 0) })
            .to(0.05, { position: new Vec3(cell.baseX - 6, cell.baseY, 0) })
            .to(0.05, { position: new Vec3(cell.baseX, cell.baseY, 0) })
            .start();
    }
}
