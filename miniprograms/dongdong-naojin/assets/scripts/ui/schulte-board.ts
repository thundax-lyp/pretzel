import {
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    Vec3,
    tween,
} from "cc";
import { addLabel, addNode, addPressFeedback, WHITE } from "./ui-builder.ts";
import { SchulteGame } from "../mini-games/schulte/schulte-game.ts";

const GRID_TOP_Y = 217;
const GRID_WIDTH = 662;
const GRID_GAP = 12;
const STATUS_Y = 261;
// 方格内数字字号：上一版为 50，这里按要求放大到 2 倍。
const CELL_FONT_SIZE = 100;
// 数字与格线之间保留的内边距；配合 SHRINK 兜底，字体完整显示且不压到格线。
const CELL_TEXT_INSET = 8;
// 打勾徽标与格线的间距、最大半径；数字实际占用半径用于避免徽标压住放大后的数字。
const BADGE_GAP = 3;
const BADGE_MAX_RADIUS = 15;
const NUMBER_HALF_HEIGHT = CELL_FONT_SIZE * 0.38;

const MUTED = new Color().fromHEX("#8A7560");
const INK = new Color().fromHEX("#1F1F1F");
const CELL_BORDER = new Color().fromHEX("#EFE3D2");
const NEXT_BORDER = new Color().fromHEX("#FFD9B0");
const FOUND_BG = new Color().fromHEX("#EDF6ED");
const FOUND_BORDER = new Color().fromHEX("#7FAE8B");
const FOUND_TEXT = new Color().fromHEX("#3E7A55");
const CHECK_GREEN = new Color().fromHEX("#4C9A5F");
const WRONG_BG = new Color().fromHEX("#FDEEEA");
const WRONG_BORDER = new Color().fromHEX("#E25B4A");
const WRONG_TEXT = new Color().fromHEX("#C0392B");

interface CellRef {
    index: number;
    number: number;
    node: Node;
    graphics: Graphics;
    label: Label;
    badge: Node;
    baseX: number;
    baseY: number;
    size: number;
}

export interface SchulteBoardCallbacks {
    onSolved: () => void;
}

export class SchulteBoard {
    private readonly game: SchulteGame;
    private readonly callbacks: SchulteBoardCallbacks;
    private readonly cells: CellRef[] = [];
    private foundLabel: Label | null = null;
    private errorLabel: Label | null = null;
    private wrongCell: number | null = null;
    private timers: ReturnType<typeof setTimeout>[] = [];
    private disposed = false;

    constructor(
        parent: Node,
        game: SchulteGame,
        callbacks: SchulteBoardCallbacks,
    ) {
        this.game = game;
        this.callbacks = callbacks;
        this.build(parent);
    }

    dispose(): void {
        this.disposed = true;
        this.timers.forEach((timer) => clearTimeout(timer));
        this.timers = [];
    }

    private build(parent: Node): void {
        const numbers = this.game.getNumbers();
        const size = Math.round(Math.sqrt(numbers.length));
        const cellSize = (GRID_WIDTH - GRID_GAP * (size - 1)) / size;
        const half = GRID_WIDTH / 2;
        const startY = GRID_TOP_Y - cellSize / 2;
        const textSize = cellSize - CELL_TEXT_INSET;

        addLabel(parent, "已找到", 26, MUTED, -271, STATUS_Y, {
            width: 120,
            align: HorizontalTextAlignment.LEFT,
        });
        this.foundLabel = addLabel(
            parent,
            `0 / ${numbers.length}`,
            34,
            INK,
            -167,
            STATUS_Y - 2,
            {
                width: 170,
                align: HorizontalTextAlignment.LEFT,
            },
        );
        this.errorLabel = addLabel(
            parent,
            "点错 0 次 · 罚 0 秒",
            26,
            MUTED,
            161,
            STATUS_Y,
            {
                width: 340,
                align: HorizontalTextAlignment.RIGHT,
            },
        );

        numbers.forEach((number, index) => {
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
            const label = addLabel(
                node,
                `${number}`,
                CELL_FONT_SIZE,
                INK,
                0,
                0,
                {
                    bold: true,
                    width: textSize,
                    height: textSize,
                    lineHeight: CELL_FONT_SIZE,
                    align: HorizontalTextAlignment.CENTER,
                },
            );
            // 徽标贴右上角；格子放不下时按剩余空间缩小，保证不覆盖数字也不越过格线。
            const badgeRadius = Math.min(
                BADGE_MAX_RADIUS,
                Math.max(
                    6,
                    (cellSize / 2 - BADGE_GAP - NUMBER_HALF_HEIGHT) / 2,
                ),
            );
            const badgeOffset = cellSize / 2 - BADGE_GAP - badgeRadius;
            const tickScale = badgeRadius / BADGE_MAX_RADIUS;
            const badge = addNode(
                node,
                "badge",
                badgeRadius * 2,
                badgeRadius * 2,
                badgeOffset,
                badgeOffset,
            );
            const badgeGraphics = badge.addComponent(Graphics);
            badgeGraphics.fillColor = CHECK_GREEN;
            badgeGraphics.circle(0, 0, badgeRadius);
            badgeGraphics.fill();
            badgeGraphics.strokeColor = WHITE;
            badgeGraphics.lineWidth = 3.5 * tickScale;
            badgeGraphics.lineCap = Graphics.LineCap.ROUND;
            badgeGraphics.moveTo(-6 * tickScale, 0);
            badgeGraphics.lineTo(-2 * tickScale, -6 * tickScale);
            badgeGraphics.lineTo(7 * tickScale, 5 * tickScale);
            badgeGraphics.stroke();
            badge.active = false;

            this.cells.push({
                index,
                number,
                node,
                graphics,
                label,
                badge,
                baseX: x,
                baseY: y,
                size: cellSize,
            });
            this.renderCell(index);
            addPressFeedback(node, () => this.handleTap(index));
        });

        this.updateStatus();
    }

    private handleTap(index: number): void {
        if (this.disposed) return;
        const outcome = this.game.tap(index);
        if (outcome === "ignored") return;
        if (outcome === "correct") {
            this.renderCell(index);
            this.updateStatus();
            if (this.game.isSolved()) this.callbacks.onSolved();
            return;
        }
        this.wrongCell = index;
        this.renderCell(index);
        this.shake(index);
        this.updateStatus();
        this.timers.push(
            setTimeout(() => {
                if (this.disposed) return;
                this.wrongCell = null;
                this.renderCell(index);
            }, 500),
        );
    }

    private renderCell(index: number): void {
        const cell = this.cells[index];
        if (cell === undefined) return;
        const half = cell.size / 2;
        const found = this.game.isFound(index);
        const isNext = this.game.getTarget() === cell.number;
        const isWrong = this.wrongCell === index;

        cell.graphics.clear();
        if (isWrong) {
            cell.graphics.fillColor = WRONG_BG;
            cell.graphics.strokeColor = WRONG_BORDER;
            cell.graphics.lineWidth = 4;
        } else if (found) {
            cell.graphics.fillColor = FOUND_BG;
            cell.graphics.strokeColor = FOUND_BORDER;
            cell.graphics.lineWidth = 3;
        } else {
            cell.graphics.fillColor = WHITE;
            cell.graphics.strokeColor = isNext ? NEXT_BORDER : CELL_BORDER;
            cell.graphics.lineWidth = isNext ? 4 : 3;
        }
        cell.graphics.roundRect(-half, -half, cell.size, cell.size, 22);
        cell.graphics.fill();
        cell.graphics.stroke();

        cell.label.color = isWrong ? WRONG_TEXT : found ? FOUND_TEXT : INK;
        cell.badge.active = found;
    }

    private updateStatus(): void {
        const game = this.game;
        if (this.foundLabel !== null) {
            this.foundLabel.string = `${game.getFoundCount()} / ${game.getNumbers().length}`;
        }
        if (this.errorLabel !== null) {
            this.errorLabel.string = `点错 ${game.getErrorCount()} 次 · 罚 ${Math.round(game.getPenaltyMs() / 1000)} 秒`;
        }
    }

    private shake(index: number): void {
        const cell = this.cells[index];
        if (cell === undefined) return;
        tween(cell.node)
            .to(0.06, { position: new Vec3(cell.baseX + 6, cell.baseY, 0) })
            .to(0.06, { position: new Vec3(cell.baseX - 6, cell.baseY, 0) })
            .to(0.06, { position: new Vec3(cell.baseX, cell.baseY, 0) })
            .start();
    }
}
