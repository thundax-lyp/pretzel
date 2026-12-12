import { Color, Graphics, Label, Node, Vec3, tween } from "cc";
import { addLabel, addNode, WHITE } from "./ui-builder.ts";
import { NumberSeriesGame } from "../mini-games/series/number-series-game.ts";

const CARD_Y = 159;
const CARD_WIDTH = 662;
const CARD_HEIGHT = 322;
const CELL_WIDTH = 114;
const CELL_HEIGHT = 150;
const CELL_Y = -26;
const CELL_X = [-268, -134, 0, 134, 268];
const OPTION_WIDTH = 322;
const OPTION_HEIGHT = 228;
const OPTION_X = [-170, 170];
const OPTION_Y = [-127, -379];

const CARD_BORDER = new Color().fromHEX("#EFE3D2");
const CELL_BG = new Color().fromHEX("#FCFAF6");
const BLANK_BG = new Color().fromHEX("#FFF7EF");
const ORANGE = new Color().fromHEX("#FF7A00");
const INK = new Color().fromHEX("#1F1F1F");
const MUTED = new Color().fromHEX("#8C7A64");
const DONE_BG = new Color().fromHEX("#EDF6ED");
const DONE_BORDER = new Color().fromHEX("#7FAE8B");
const DONE_TEXT = new Color().fromHEX("#3E7A55");
const WRONG_BG = new Color().fromHEX("#FDEEEA");
const WRONG_BORDER = new Color().fromHEX("#E25B4A");
const WRONG_TEXT = new Color().fromHEX("#C0392B");

interface OptionRef {
    index: number;
    node: Node;
    graphics: Graphics;
    label: Label;
    baseX: number;
    baseY: number;
}

export interface NumberSeriesBoardCallbacks {
    onSolved: () => void;
    onFailed: () => void;
}

export class NumberSeriesBoard {
    private readonly game: NumberSeriesGame;
    private readonly callbacks: NumberSeriesBoardCallbacks;
    private readonly options: OptionRef[] = [];
    private timer: ReturnType<typeof setTimeout> | null = null;
    private locked = false;
    private disposed = false;

    constructor(
        parent: Node,
        game: NumberSeriesGame,
        callbacks: NumberSeriesBoardCallbacks,
    ) {
        this.game = game;
        this.callbacks = callbacks;
        this.build(parent);
    }

    dispose(): void {
        this.disposed = true;
        if (this.timer !== null) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }

    private build(parent: Node): void {
        const series = this.game.getSeries();
        if (series === null) return;

        const card = addNode(
            parent,
            "series-card",
            CARD_WIDTH,
            CARD_HEIGHT,
            0,
            CARD_Y,
        );
        const cardGraphics = card.addComponent(Graphics);
        cardGraphics.fillColor = WHITE;
        cardGraphics.strokeColor = CARD_BORDER;
        cardGraphics.lineWidth = 2;
        cardGraphics.roundRect(
            -CARD_WIDTH / 2,
            -CARD_HEIGHT / 2,
            CARD_WIDTH,
            CARD_HEIGHT,
            28,
        );
        cardGraphics.fill();
        cardGraphics.stroke();
        addLabel(card, "找出规律，填入缺少的数字", 26, MUTED, 0, 112, {
            width: 600,
        });

        for (let index = 0; index < CELL_X.length; index += 1) {
            const isBlank = index === CELL_X.length - 1;
            const cell = addNode(
                card,
                `series-cell-${index}`,
                CELL_WIDTH,
                CELL_HEIGHT,
                CELL_X[index],
                CELL_Y,
            );
            const graphics = cell.addComponent(Graphics);
            if (isBlank) {
                graphics.fillColor = BLANK_BG;
                graphics.roundRect(
                    -CELL_WIDTH / 2,
                    -CELL_HEIGHT / 2,
                    CELL_WIDTH,
                    CELL_HEIGHT,
                    24,
                );
                graphics.fill();
                drawDashedBorder(graphics, CELL_WIDTH, CELL_HEIGHT, 1.5);
                addLabel(cell, "?", 82, ORANGE, 0, 0, { bold: true });
            } else {
                graphics.fillColor = CELL_BG;
                graphics.strokeColor = CARD_BORDER;
                graphics.lineWidth = 2;
                graphics.roundRect(
                    -CELL_WIDTH / 2,
                    -CELL_HEIGHT / 2,
                    CELL_WIDTH,
                    CELL_HEIGHT,
                    24,
                );
                graphics.fill();
                graphics.stroke();
                addLabel(cell, `${series.terms[index]}`, 82, INK, 0, 0, {
                    bold: true,
                });
            }
        }

        series.options.forEach((option, index) => {
            const x = OPTION_X[index % 2];
            const y = OPTION_Y[Math.floor(index / 2)];
            const node = addNode(
                parent,
                `series-option-${index}`,
                OPTION_WIDTH,
                OPTION_HEIGHT,
                x,
                y,
            );
            const graphics = node.addComponent(Graphics);
            graphics.fillColor = WHITE;
            graphics.strokeColor = CARD_BORDER;
            graphics.lineWidth = 2;
            graphics.roundRect(
                -OPTION_WIDTH / 2,
                -OPTION_HEIGHT / 2,
                OPTION_WIDTH,
                OPTION_HEIGHT,
                28,
            );
            graphics.fill();
            graphics.stroke();
            const label = addLabel(node, `${option}`, 96, INK, 0, 0, {
                bold: true,
            });
            this.options.push({
                index,
                node,
                graphics,
                label,
                baseX: x,
                baseY: y,
            });
            node.on(Node.EventType.TOUCH_END, () => this.handleTap(index));
        });
    }

    private handleTap(index: number): void {
        if (this.disposed || this.locked) return;
        const outcome = this.game.tapOption(index);
        if (outcome === "ignored") return;
        this.locked = true;
        if (outcome === "correct") {
            this.paintOption(index, "correct");
            this.callbacks.onSolved();
            return;
        }
        this.paintOption(index, "wrong");
        this.shake(index);
        this.timer = setTimeout(() => {
            this.timer = null;
            if (!this.disposed) this.callbacks.onFailed();
        }, 350);
    }

    private paintOption(index: number, state: "correct" | "wrong"): void {
        const option = this.options.find((item) => item.index === index);
        if (option === undefined) return;
        option.graphics.clear();
        option.graphics.fillColor = state === "correct" ? DONE_BG : WRONG_BG;
        option.graphics.strokeColor =
            state === "correct" ? DONE_BORDER : WRONG_BORDER;
        option.graphics.lineWidth = 4;
        option.graphics.roundRect(
            -OPTION_WIDTH / 2,
            -OPTION_HEIGHT / 2,
            OPTION_WIDTH,
            OPTION_HEIGHT,
            28,
        );
        option.graphics.fill();
        option.graphics.stroke();
        option.label.color = state === "correct" ? DONE_TEXT : WRONG_TEXT;
    }

    private shake(index: number): void {
        const option = this.options.find((item) => item.index === index);
        if (option === undefined) return;
        tween(option.node)
            .to(0.06, { position: new Vec3(option.baseX + 8, option.baseY, 0) })
            .to(0.06, { position: new Vec3(option.baseX - 8, option.baseY, 0) })
            .to(0.06, { position: new Vec3(option.baseX, option.baseY, 0) })
            .start();
    }
}

function drawDashedBorder(
    graphics: Graphics,
    width: number,
    height: number,
    inset: number,
): void {
    graphics.strokeColor = ORANGE;
    graphics.lineWidth = 3;
    graphics.lineCap = Graphics.LineCap.ROUND;
    const dash = 10;
    const gap = 8;
    const corner = 26;
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    for (
        let x = -halfWidth + corner;
        x + dash <= halfWidth - corner;
        x += dash + gap
    ) {
        graphics.moveTo(x, halfHeight - inset);
        graphics.lineTo(x + dash, halfHeight - inset);
        graphics.moveTo(x, -halfHeight + inset);
        graphics.lineTo(x + dash, -halfHeight + inset);
    }
    for (
        let y = -halfHeight + corner;
        y + dash <= halfHeight - corner;
        y += dash + gap
    ) {
        graphics.moveTo(halfWidth - inset, y);
        graphics.lineTo(halfWidth - inset, y + dash);
        graphics.moveTo(-halfWidth + inset, y);
        graphics.lineTo(-halfWidth + inset, y + dash);
    }
    graphics.stroke();
}
