import {
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    RichText,
    Vec3,
    tween,
} from "cc";
import { addLabel, addNode, scaleFontSize, WHITE } from "./ui-builder.ts";
import { ArithmeticGame } from "../mini-games/arithmetic/arithmetic-game.ts";

// 卡片顶边需留在页面计时行（进度条 y=345）下方，否则会盖住倒计时。
const CARD_Y = 159;
const CARD_WIDTH = 662;
const CARD_HEIGHT = 322;
const OPTION_WIDTH = 322;
const OPTION_HEIGHT = 214;
const OPTION_X = [-170, 170];
const OPTION_Y = [-120, -352];
const DOT_END_X = 290;
const DOT_STEP = 24;
const DOT_Y = 117;

const CARD_BORDER = new Color().fromHEX("#EFE3D2");
const MUTED_BROWN = new Color().fromHEX("#7A6A57");
const ORANGE = new Color().fromHEX("#FF7A00");
const DOT_EMPTY_BORDER = new Color().fromHEX("#DCC9AE");
const WRONG = new Color().fromHEX("#E25B4A");
const INK = new Color().fromHEX("#1F1F1F");
const DONE_BG = new Color().fromHEX("#EDF6ED");
const DONE_BORDER = new Color().fromHEX("#7FAE8B");
const DONE_TEXT = new Color().fromHEX("#3E7A55");
const WRONG_BG = new Color().fromHEX("#FDEEEA");
const WRONG_TEXT = new Color().fromHEX("#C0392B");

interface OptionRef {
    index: number;
    node: Node;
    graphics: Graphics;
    label: Label;
    baseX: number;
    baseY: number;
}

export interface ArithmeticBoardCallbacks {
    onSolved: () => void;
}

export class ArithmeticBoard {
    private readonly game: ArithmeticGame;
    private readonly callbacks: ArithmeticBoardCallbacks;
    private readonly options: OptionRef[] = [];
    private readonly dots: Graphics[] = [];
    private equation: RichText | null = null;
    private correctLabel: Label | null = null;
    private timer: ReturnType<typeof setTimeout> | null = null;
    private locked = false;
    private disposed = false;

    constructor(
        parent: Node,
        game: ArithmeticGame,
        callbacks: ArithmeticBoardCallbacks,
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
            "arithmetic-card",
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

        addLabel(card, "已答对", 30, MUTED_BROWN, -234, 103, {
            width: 130,
            align: HorizontalTextAlignment.LEFT,
        });
        this.correctLabel = addLabel(card, "0", 34, ORANGE, -158, 103, {
            width: 46,
            bold: true,
        });

        const total = this.game.getQuestionCount();
        addLabel(card, `/ ${total}`, 30, MUTED_BROWN, -100, 103, {
            width: 80,
            align: HorizontalTextAlignment.LEFT,
        });

        for (let index = 0; index < total; index += 1) {
            const x = DOT_END_X - (total - 1 - index) * DOT_STEP;
            const dot = addNode(
                card,
                `progress-dot-${index}`,
                18,
                18,
                x,
                DOT_Y,
            );
            this.dots.push(dot.addComponent(Graphics));
        }

        const equation = addNode(card, "equation", 0, 0, 0, -61);
        this.equation = equation.addComponent(RichText);
        this.equation.horizontalAlign = HorizontalTextAlignment.CENTER;
        this.equation.fontSize = scaleFontSize(132);
        this.equation.lineHeight = Math.round(this.equation.fontSize * 1.22);

        for (let index = 0; index < 4; index += 1) {
            const x = OPTION_X[index % 2];
            const y = OPTION_Y[Math.floor(index / 2)];
            const node = addNode(
                parent,
                `arithmetic-option-${index}`,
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
            const label = addLabel(node, "0", 96, INK, 0, 0, { bold: true });
            this.options.push({
                index,
                node,
                graphics,
                label,
                baseX: x,
                baseY: y,
            });
            node.on(Node.EventType.TOUCH_END, () => this.handleTap(index));
        }
    }

    private renderQuestion(): void {
        const question = this.game.getQuestion();
        if (question === null) return;
        this.renderEquation(question.text);
        question.options.forEach((option, index) => {
            const ref = this.options[index];
            if (ref === undefined) return;
            ref.label.string = `${option}`;
            this.paintOption(ref, "idle");
        });
        this.refreshProgress();
    }

    private renderEquation(text: string): void {
        const equation = this.equation;
        if (equation === null) return;
        const tokens = text.split(" ");
        const body = tokens
            .map((token) =>
                /^\d+$/.test(token)
                    ? `<color=#1F1F1F>${token}</color>`
                    : `<color=#B26B00>${token}</color>`,
            )
            .join(" ");
        equation.fontSize = scaleFontSize(tokens.length > 3 ? 96 : 132);
        equation.lineHeight = Math.round(equation.fontSize * 1.22);
        equation.string = `${body} <color=#B26B00>=</color> <color=#FF7A00>?</color>`;
    }

    private refreshProgress(): void {
        if (this.correctLabel !== null) {
            this.correctLabel.string = `${this.game.getCorrectCount()}`;
        }
        const results = this.game.getResults();
        this.dots.forEach((dot, index) => {
            dot.clear();
            if (index < results.length) {
                dot.fillColor = results[index] === "correct" ? ORANGE : WRONG;
                dot.circle(0, 0, 9);
                dot.fill();
            } else {
                dot.fillColor = WHITE;
                dot.strokeColor = DOT_EMPTY_BORDER;
                dot.lineWidth = 2;
                dot.circle(0, 0, 8);
                dot.fill();
                dot.stroke();
            }
        });
    }

    private handleTap(index: number): void {
        if (this.disposed || this.locked) return;
        const outcome = this.game.tapOption(index);
        if (outcome === "ignored") return;
        this.locked = true;
        const ref = this.options[index];
        if (ref !== undefined)
            this.paintOption(ref, outcome === "correct" ? "correct" : "wrong");
        this.refreshProgress();
        if (outcome === "wrong" && ref !== undefined) this.shake(ref);
        this.timer = setTimeout(() => {
            this.timer = null;
            if (this.disposed) return;
            if (this.game.isSolved()) {
                this.callbacks.onSolved();
                return;
            }
            this.locked = false;
            this.renderQuestion();
        }, 380);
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
            ref.graphics.strokeColor = WRONG;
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
