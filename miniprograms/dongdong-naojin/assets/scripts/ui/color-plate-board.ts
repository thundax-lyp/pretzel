import { Color, Graphics, Label, Node, Vec3, tween } from "cc";
import { addLabel, addNode, WHITE } from "./ui-builder.ts";
import { ColorPlateGame } from "../mini-games/color-plate/color-plate-game.ts";
import {
    isDigitDot,
    type ColorPlateQuestion,
    type PlateStyle,
} from "../mini-games/color-plate/color-plate.ts";

// 卡片顶边需留在页面计时行（进度条 y=345）下方，否则会盖住倒计时。
const CARD_Y = 61;
const CARD_WIDTH = 662;
const CARD_HEIGHT = 518;
const PLATE_RADIUS = 232;
const DOT_STEP = 24;
const DOT_RADIUS = 7;
const RING_RADIUS = 8;
const RING_LINE = 3;
const SQUARE_SIZE = 12;
const DOT_LIMIT = 214;
const DIGIT_HALF_WIDTH = 23;
const OPTION_WIDTH = 322;
const OPTION_HEIGHT = 182;
const OPTION_X = [-170, 170];
const OPTION_Y = [-310, -508];

const CARD_BORDER = new Color().fromHEX("#EFE3D2");
const INK = new Color().fromHEX("#1F1F1F");
const DONE_BG = new Color().fromHEX("#EDF6ED");
const DONE_BORDER = new Color().fromHEX("#7FAE8B");
const DONE_TEXT = new Color().fromHEX("#3E7A55");
const WRONG_BG = new Color().fromHEX("#FDEEEA");
const WRONG_BORDER = new Color().fromHEX("#E25B4A");
const WRONG_TEXT = new Color().fromHEX("#C0392B");

interface OptionRef {
    node: Node;
    graphics: Graphics;
    label: Label;
    baseX: number;
    baseY: number;
}

export interface ColorPlateBoardCallbacks {
    onSolved: () => void;
    onFailed: () => void;
}

export class ColorPlateBoard {
    private readonly game: ColorPlateGame;
    private readonly callbacks: ColorPlateBoardCallbacks;
    private readonly options: OptionRef[] = [];
    private plateGraphics: Graphics | null = null;
    private timer: ReturnType<typeof setTimeout> | null = null;
    private locked = false;
    private disposed = false;

    constructor(
        parent: Node,
        game: ColorPlateGame,
        callbacks: ColorPlateBoardCallbacks,
    ) {
        this.game = game;
        this.callbacks = callbacks;
        this.build(parent);
        this.renderQuestion();
    }

    dispose(): void {
        this.disposed = true;
        if (this.timer !== null) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }

    private build(parent: Node): void {
        const card = addNode(
            parent,
            "plate-card",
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
        const plate = addNode(
            card,
            "plate",
            PLATE_RADIUS * 2,
            PLATE_RADIUS * 2,
            0,
            0,
        );
        this.plateGraphics = plate.addComponent(Graphics);

        for (let index = 0; index < 4; index += 1) {
            const x = OPTION_X[index % 2];
            const y = OPTION_Y[Math.floor(index / 2)];
            const node = addNode(
                parent,
                `plate-option-${index}`,
                OPTION_WIDTH,
                OPTION_HEIGHT,
                x,
                y,
            );
            const graphics = node.addComponent(Graphics);
            const label = addLabel(node, "0", 92, INK, 0, 0, { bold: true });
            this.options.push({ node, graphics, label, baseX: x, baseY: y });
            this.paintOption(this.options[index], "idle");
            node.on(Node.EventType.TOUCH_END, () => this.handleTap(index));
        }
    }

    private renderQuestion(): void {
        const question = this.game.getQuestion();
        if (question === null) return;
        this.drawPlate(question);
        question.options.forEach((digit, index) => {
            const option = this.options[index];
            if (option === undefined) return;
            option.label.string = `${digit}`;
            this.paintOption(option, "idle");
        });
    }

    private drawPlate(question: ColorPlateQuestion): void {
        const graphics = this.plateGraphics;
        if (graphics === null) return;
        graphics.clear();
        graphics.fillColor = new Color().fromHEX(question.colors.background);
        graphics.circle(0, 0, PLATE_RADIUS);
        graphics.fill();

        const baseCells: [number, number][] = [];
        const targetCells: [number, number][] = [];
        for (let x = -DOT_LIMIT; x <= DOT_LIMIT; x += DOT_STEP) {
            for (let y = -DOT_LIMIT; y <= DOT_LIMIT; y += DOT_STEP) {
                if (Math.hypot(x, y) > DOT_LIMIT) continue;
                if (isDigitDot(x, y, question.digit, DIGIT_HALF_WIDTH)) {
                    targetCells.push([x, y]);
                } else {
                    baseCells.push([x, y]);
                }
            }
        }

        this.paintCells(
            graphics,
            baseCells,
            question.colors.base,
            question.style,
        );
        this.paintCells(
            graphics,
            targetCells,
            question.colors.target,
            question.style,
        );

        graphics.strokeColor = new Color().fromHEX(question.colors.ring);
        graphics.lineWidth = 3;
        graphics.circle(0, 0, PLATE_RADIUS);
        graphics.stroke();
    }

    // 目标数字与底图使用同一种形状，仅靠颜色区分；样式只决定这一局的图版外观。
    private paintCells(
        graphics: Graphics,
        cells: [number, number][],
        color: string,
        style: PlateStyle,
    ): void {
        if (style === "ring") {
            graphics.strokeColor = new Color().fromHEX(color);
            graphics.lineWidth = RING_LINE;
            cells.forEach(([x, y]) => graphics.circle(x, y, RING_RADIUS));
            graphics.stroke();
            return;
        }
        graphics.fillColor = new Color().fromHEX(color);
        cells.forEach(([x, y]) => {
            if (style === "square") {
                graphics.rect(
                    x - SQUARE_SIZE / 2,
                    y - SQUARE_SIZE / 2,
                    SQUARE_SIZE,
                    SQUARE_SIZE,
                );
                return;
            }
            graphics.circle(x, y, DOT_RADIUS);
        });
        graphics.fill();
    }

    private handleTap(index: number): void {
        if (this.disposed || this.locked) return;
        const outcome = this.game.tapOption(index);
        if (outcome === "ignored") return;
        this.locked = true;
        const option = this.options[index];
        if (option !== undefined) {
            this.paintOption(
                option,
                outcome === "correct" ? "correct" : "wrong",
            );
        }
        this.timer = setTimeout(
            () => {
                this.timer = null;
                if (this.disposed) return;
                if (outcome === "wrong") {
                    this.callbacks.onFailed();
                    return;
                }
                if (this.game.isSolved()) {
                    this.callbacks.onSolved();
                    return;
                }
                this.locked = false;
                this.renderQuestion();
            },
            outcome === "wrong" ? 380 : 260,
        );
        if (outcome === "wrong" && option !== undefined) this.shake(option);
    }

    private paintOption(
        ref: OptionRef,
        state: "idle" | "correct" | "wrong",
    ): void {
        ref.graphics.clear();
        if (state === "correct") {
            ref.graphics.fillColor = DONE_BG;
            ref.graphics.strokeColor = DONE_BORDER;
            ref.graphics.lineWidth = 4;
        } else if (state === "wrong") {
            ref.graphics.fillColor = WRONG_BG;
            ref.graphics.strokeColor = WRONG_BORDER;
            ref.graphics.lineWidth = 4;
        } else {
            ref.graphics.fillColor = WHITE;
            ref.graphics.strokeColor = CARD_BORDER;
            ref.graphics.lineWidth = 2;
        }
        ref.graphics.roundRect(
            -OPTION_WIDTH / 2,
            -OPTION_HEIGHT / 2,
            OPTION_WIDTH,
            OPTION_HEIGHT,
            28,
        );
        ref.graphics.fill();
        ref.graphics.stroke();
        ref.label.color =
            state === "correct"
                ? DONE_TEXT
                : state === "wrong"
                  ? WRONG_TEXT
                  : INK;
    }

    private shake(ref: OptionRef): void {
        tween(ref.node)
            .to(0.06, { position: new Vec3(ref.baseX + 8, ref.baseY, 0) })
            .to(0.06, { position: new Vec3(ref.baseX - 8, ref.baseY, 0) })
            .to(0.06, { position: new Vec3(ref.baseX, ref.baseY, 0) })
            .start();
    }
}
