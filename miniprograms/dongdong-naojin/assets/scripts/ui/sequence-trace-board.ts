import { Color, Graphics, Label, Node, Vec3, tween } from "cc";
import {
    addGraphics,
    addLabel,
    addNode,
    addPressFeedback,
    WHITE,
} from "./ui-builder.ts";
import { SequenceTraceGame } from "../mini-games/sequence-trace/sequence-trace-game.ts";

const CELL_SIZE = 204;
const CELL_RADIUS = 32;
const CELL_STEP = 229;
const CELL_X = [-CELL_STEP, 0, CELL_STEP];
const CELL_Y = [-5, -234, -463];
const NOTICE_Y = 211;

const CARD_BG = new Color().fromHEX("#FFF4E8");
const CARD_BORDER = new Color().fromHEX("#FFD9B0");
const CARD_TEXT = new Color().fromHEX("#B26B00");
const CELL_BORDER = new Color().fromHEX("#EFE3D2");
const HIGHLIGHT = new Color().fromHEX("#FF7A00");
const DONE_BG = new Color().fromHEX("#EDF6ED");
const DONE_BORDER = new Color().fromHEX("#7FAE8B");
const CHECK = new Color().fromHEX("#4C9A5F");
const WRONG_BG = new Color().fromHEX("#FDECEA");
const WRONG_BORDER = new Color().fromHEX("#E05A4F");
const DOT_IDLE = new Color().fromHEX("#E3D3BE");
const COUNT_TEXT = new Color().fromHEX("#8A7560");

type CellState = "idle" | "highlight" | "correct" | "wrong";

// 进入页面后先停顿 2 秒再开始自动演示，保证用户先看清整个棋盘。
const DEMO_DELAY_MS = 2000;
// 相邻两格演示之间的间隔。
const STEP_GAP_MS = 200;
// 本局被暂停时轮询等待的间隔。
const PAUSE_POLL_MS = 100;

interface CellRef {
    index: number;
    node: Node;
    graphics: Graphics;
    check: Node;
    baseX: number;
    baseY: number;
}

export interface SequenceBoardCallbacks {
    onStatus: (text: string) => void;
    onSolved: () => void;
    onFailed: () => void;
}

export class SequenceTraceBoard {
    private readonly game: SequenceTraceGame;
    private readonly callbacks: SequenceBoardCallbacks;
    private readonly cells: CellRef[] = [];
    private readonly dotGraphics: Graphics[] = [];
    private titleLabel: Label | null = null;
    private countLabel: Label | null = null;
    private timers: ReturnType<typeof setTimeout>[] = [];
    private disposed = false;

    constructor(
        parent: Node,
        game: SequenceTraceGame,
        callbacks: SequenceBoardCallbacks,
    ) {
        this.game = game;
        this.callbacks = callbacks;
        this.build(parent);
        this.startPresentation();
    }

    dispose(): void {
        this.disposed = true;
        this.timers.forEach((timer) => clearTimeout(timer));
        this.timers = [];
    }

    private build(parent: Node): void {
        this.buildNotice(parent);

        CELL_X.forEach((x) => {
            CELL_Y.forEach((y) => {
                const index = this.cells.length;
                const node = addNode(
                    parent,
                    `cell-${index}`,
                    CELL_SIZE,
                    CELL_SIZE,
                    x,
                    y,
                );
                const graphics = node.addComponent(Graphics);
                const check = addLabel(node, "✓", 72, CHECK, 0, 0, {
                    bold: true,
                }).node;
                check.active = false;
                this.cells.push({
                    index,
                    node,
                    graphics,
                    check,
                    baseX: x,
                    baseY: y,
                });
                this.renderCell(index, "idle");
                addPressFeedback(node, () => this.handleTap(index));
            });
        });
    }

    private buildNotice(parent: Node): void {
        const card = addGraphics(parent, 662, 128, 0, NOTICE_Y);
        card.fillColor = CARD_BG;
        card.strokeColor = CARD_BORDER;
        card.lineWidth = 2;
        card.roundRect(-331, -64, 662, 128, 24);
        card.fill();
        card.stroke();

        this.titleLabel = addLabel(
            parent,
            "记住点亮的顺序",
            44,
            CARD_TEXT,
            0,
            NOTICE_Y + 10,
            {
                bold: true,
            },
        );

        const steps = this.game.getSteps();
        // 进度点最多 8 个：整体左移并按固定间距排布，避免与右侧计数重叠。
        const dotStep = 26;
        const dotStart = -((steps - 1) * dotStep) / 2 - 50;
        for (let index = 0; index < steps; index += 1) {
            const dot = addGraphics(
                parent,
                18,
                18,
                dotStart + index * dotStep,
                NOTICE_Y - 38,
            );
            this.dotGraphics.push(dot);
        }
        this.countLabel = addLabel(
            parent,
            `0 / ${steps}`,
            26,
            COUNT_TEXT,
            135,
            NOTICE_Y - 48,
            {
                width: 100,
            },
        );
        this.updateNotice();
    }

    private startPresentation(): void {
        if (this.titleLabel !== null) this.titleLabel.string = "准备观看演示";
        this.callbacks.onStatus("2 秒后自动演示点亮顺序");
        this.timers.push(setTimeout(() => this.playStep(0), DEMO_DELAY_MS));
    }

    private playStep(index: number): void {
        if (this.disposed) return;
        // 设置弹窗暂停本局时演示同步暂停，恢复后从当前一步继续。
        if (!this.game.isRunning()) {
            this.timers.push(
                setTimeout(() => this.playStep(index), PAUSE_POLL_MS),
            );
            return;
        }
        const sequence = this.game.getDisplaySequence();
        if (index >= sequence.length) {
            this.game.beginInput();
            const text = "请按顺序点击";
            if (this.titleLabel !== null) this.titleLabel.string = text;
            this.callbacks.onStatus(text);
            return;
        }
        if (index === 0 && this.titleLabel !== null) {
            this.titleLabel.string = "记住点亮的顺序";
        }
        const cell = sequence[index];
        this.renderCell(cell, "highlight");
        this.timers.push(
            setTimeout(() => {
                if (this.disposed) return;
                this.renderCell(cell, "idle");
                this.timers.push(
                    setTimeout(() => this.playStep(index + 1), STEP_GAP_MS),
                );
            }, this.game.getHighlightMs()),
        );
    }

    private handleTap(index: number): void {
        if (this.disposed || this.game.isPresenting()) return;
        const outcome = this.game.tap(index);
        if (outcome === "ignored") return;
        if (outcome === "correct") {
            this.renderCell(index, "correct");
            this.updateNotice();
            if (this.game.isSolved()) this.callbacks.onSolved();
            return;
        }
        this.renderCell(index, "wrong");
        this.shake(index);
        this.callbacks.onStatus("点错了");
        this.timers.push(
            setTimeout(() => {
                if (!this.disposed) this.callbacks.onFailed();
            }, 450),
        );
    }

    private renderCell(index: number, state: CellState): void {
        const cell = this.cells[index];
        if (cell === undefined) return;
        const half = CELL_SIZE / 2;
        cell.graphics.clear();
        if (state === "highlight") {
            cell.graphics.fillColor = HIGHLIGHT;
            cell.graphics.roundRect(
                -half,
                -half,
                CELL_SIZE,
                CELL_SIZE,
                CELL_RADIUS,
            );
            cell.graphics.fill();
        } else if (state === "correct") {
            cell.graphics.fillColor = DONE_BG;
            cell.graphics.strokeColor = DONE_BORDER;
            cell.graphics.lineWidth = 3;
            cell.graphics.roundRect(
                -half,
                -half,
                CELL_SIZE,
                CELL_SIZE,
                CELL_RADIUS,
            );
            cell.graphics.fill();
            cell.graphics.stroke();
        } else if (state === "wrong") {
            cell.graphics.fillColor = WRONG_BG;
            cell.graphics.strokeColor = WRONG_BORDER;
            cell.graphics.lineWidth = 4;
            cell.graphics.roundRect(
                -half,
                -half,
                CELL_SIZE,
                CELL_SIZE,
                CELL_RADIUS,
            );
            cell.graphics.fill();
            cell.graphics.stroke();
        } else {
            cell.graphics.fillColor = WHITE;
            cell.graphics.strokeColor = CELL_BORDER;
            cell.graphics.lineWidth = 3;
            cell.graphics.roundRect(
                -half,
                -half,
                CELL_SIZE,
                CELL_SIZE,
                CELL_RADIUS,
            );
            cell.graphics.fill();
            cell.graphics.stroke();
        }
        cell.check.active = state === "correct";
    }

    private updateNotice(): void {
        const cursor = this.game.getCursor();
        const steps = this.game.getSteps();
        this.dotGraphics.forEach((dot, index) => {
            dot.clear();
            dot.fillColor = index < cursor ? HIGHLIGHT : DOT_IDLE;
            dot.circle(0, 0, 9);
            dot.fill();
        });
        if (this.countLabel !== null)
            this.countLabel.string = `${cursor} / ${steps}`;
    }

    private shake(index: number): void {
        const cell = this.cells[index];
        if (cell === undefined) return;
        tween(cell.node)
            .to(0.06, { position: new Vec3(cell.baseX + 8, cell.baseY, 0) })
            .to(0.06, { position: new Vec3(cell.baseX - 8, cell.baseY, 0) })
            .to(0.06, { position: new Vec3(cell.baseX, cell.baseY, 0) })
            .start();
    }
}
