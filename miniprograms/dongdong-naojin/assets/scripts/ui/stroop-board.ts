import {
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    Vec3,
    tween,
} from "cc";
import {
    addButton,
    addLabel,
    addNode,
    scaleFontSize,
    WHITE,
} from "./ui-builder.ts";
import { StroopGame } from "../mini-games/stroop/stroop-game.ts";
import { STROOP_COLORS } from "../mini-games/stroop/stroop-questions.ts";

const CARD_Y = 40;
const CARD_WIDTH = 662;
const CARD_HEIGHT = 470;
const CARD_BORDER = new Color().fromHEX("#EFE3D2");
const MUTED_BROWN = new Color().fromHEX("#7A6A57");
const ORANGE = new Color().fromHEX("#FF7A00");
const CIRCLE_BG = new Color().fromHEX("#F4F8FE");
const PROMPT_BG = new Color().fromHEX("#FFF1E3");
const PROMPT_BORDER = new Color().fromHEX("#F3DCC2");
const PROMPT_TITLE = new Color().fromHEX("#B26B00");
const INK = new Color().fromHEX("#1F1F1F");
const DOT_EMPTY_BORDER = new Color().fromHEX("#DCC9AE");
const NO_BORDER = new Color().fromHEX("#C0AE94");
const NO_TEXT = new Color().fromHEX("#4A4038");
const NO_ICON_BG = new Color().fromHEX("#F1E7DA");
const NO_ICON_STROKE = new Color().fromHEX("#6B5B48");

const DOT_START_X = 299;
const DOT_STEP = 24;

export interface StroopBoardCallbacks {
    onSolved: () => void;
    onFailed: () => void;
}

export class StroopBoard {
    private readonly game: StroopGame;
    private readonly callbacks: StroopBoardCallbacks;
    private readonly dots: Graphics[] = [];
    private card: Node | null = null;
    private charLabel: Label | null = null;
    private promptLabel: Label | null = null;
    private streakValue: Label | null = null;
    private streakTotal: Label | null = null;
    private timer: ReturnType<typeof setTimeout> | null = null;
    private disposed = false;

    constructor(
        parent: Node,
        game: StroopGame,
        callbacks: StroopBoardCallbacks,
    ) {
        this.game = game;
        this.callbacks = callbacks;
        this.build(parent);
        this.render();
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
            "stroop-card",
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
        this.card = card;

        addLabel(card, "连对", 30, MUTED_BROWN, -259, 193, {
            width: 80,
            align: HorizontalTextAlignment.LEFT,
        });
        this.streakValue = addLabel(card, "0", 34, ORANGE, -175, 193, {
            width: 60,
            align: HorizontalTextAlignment.LEFT,
            bold: true,
        });
        this.streakTotal = addLabel(card, "/ 0", 30, MUTED_BROWN, -88, 193, {
            width: 120,
            align: HorizontalTextAlignment.LEFT,
        });

        const circle = addNode(card, "char-circle", 410, 410, 0, -20);
        const circleGraphics = circle.addComponent(Graphics);
        circleGraphics.fillColor = CIRCLE_BG;
        circleGraphics.circle(0, 0, 205);
        circleGraphics.fill();

        this.charLabel = addLabel(card, "红", 280, INK, 0, -20, { bold: true });
        this.charLabel.lineHeight = scaleFontSize(300);

        const prompt = addNode(
            parent,
            "stroop-prompt",
            CARD_WIDTH,
            152,
            0,
            -300,
        );
        const promptGraphics = prompt.addComponent(Graphics);
        promptGraphics.fillColor = PROMPT_BG;
        promptGraphics.strokeColor = PROMPT_BORDER;
        promptGraphics.lineWidth = 2;
        promptGraphics.roundRect(-331, -76, 662, 152, 24);
        promptGraphics.fill();
        promptGraphics.stroke();
        addLabel(
            prompt,
            "请判断这句描述 —— 对还是错？",
            26,
            PROMPT_TITLE,
            0,
            40,
        );
        this.promptLabel = addLabel(prompt, "", 44, INK, 0, -16, {
            width: 620,
            bold: true,
        });

        this.buildDots(parent);
        this.buildAnswerButtons(parent);
    }

    private buildDots(parent: Node): void {
        const total = this.game.getQuestionCount();
        for (let index = 0; index < total; index += 1) {
            const x = DOT_START_X - (total - 1 - index) * DOT_STEP;
            const dot = addNode(
                parent,
                `dot-${index}`,
                18,
                18,
                x,
                CARD_Y + 193,
            );
            this.dots.push(dot.addComponent(Graphics));
        }
    }

    private buildAnswerButtons(parent: Node): void {
        const yes = addButton(parent, "yes-button", 322, 196, -171, -480, {
            radius: 28,
            fill: ORANGE,
            onPress: () => this.handleAnswer(true),
        });
        const yesIcon = addNode(yes, "yes-icon", 44, 44, 0, 48);
        const yesGraphics = yesIcon.addComponent(Graphics);
        yesGraphics.fillColor = new Color(255, 255, 255, 56);
        yesGraphics.circle(0, 0, 22);
        yesGraphics.fill();
        yesGraphics.strokeColor = WHITE;
        yesGraphics.lineWidth = 5;
        yesGraphics.lineCap = Graphics.LineCap.ROUND;
        yesGraphics.moveTo(-9, 0);
        yesGraphics.lineTo(-2, 7);
        yesGraphics.lineTo(10, -8);
        yesGraphics.stroke();
        addLabel(yes, "是", 84, WHITE, 0, -40, { bold: true });

        const no = addButton(parent, "no-button", 322, 196, 171, -480, {
            radius: 28,
            fill: WHITE,
            stroke: NO_BORDER,
            strokeWidth: 3,
            onPress: () => this.handleAnswer(false),
        });
        const noIcon = addNode(no, "no-icon", 44, 44, 0, 48);
        const noGraphics = noIcon.addComponent(Graphics);
        noGraphics.fillColor = NO_ICON_BG;
        noGraphics.circle(0, 0, 22);
        noGraphics.fill();
        noGraphics.strokeColor = NO_ICON_STROKE;
        noGraphics.lineWidth = 5;
        noGraphics.lineCap = Graphics.LineCap.ROUND;
        noGraphics.moveTo(-8, -8);
        noGraphics.lineTo(8, 8);
        noGraphics.moveTo(8, -8);
        noGraphics.lineTo(-8, 8);
        noGraphics.stroke();
        addLabel(no, "否", 84, NO_TEXT, 0, -40, { bold: true });
    }

    private handleAnswer(choice: boolean): void {
        if (this.disposed) return;
        const outcome = this.game.answer(choice);
        if (outcome === "ignored") return;
        if (outcome === "correct") {
            this.render();
            if (this.game.isSolved()) this.callbacks.onSolved();
            return;
        }
        if (this.card !== null) {
            const card = this.card;
            tween(card)
                .to(0.06, { position: new Vec3(8, CARD_Y, 0) })
                .to(0.06, { position: new Vec3(-8, CARD_Y, 0) })
                .to(0.06, { position: new Vec3(0, CARD_Y, 0) })
                .start();
        }
        this.timer = setTimeout(() => {
            this.timer = null;
            if (!this.disposed) this.callbacks.onFailed();
        }, 350);
    }

    private render(): void {
        const question = this.game.getQuestion();
        const correct = this.game.getCorrectCount();
        const total = this.game.getQuestionCount();
        if (this.streakValue !== null) this.streakValue.string = `${correct}`;
        if (this.streakTotal !== null) this.streakTotal.string = `/ ${total}`;
        this.dots.forEach((dot, index) => {
            dot.clear();
            if (index < correct) {
                dot.fillColor = ORANGE;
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
        if (question === null) return;
        const word = STROOP_COLORS[question.word];
        const display = STROOP_COLORS[question.display];
        const ask = STROOP_COLORS[question.ask];
        if (this.charLabel !== null) {
            this.charLabel.string = word.name;
            this.charLabel.color = new Color().fromHEX(display.hex);
        }
        if (this.promptLabel !== null) {
            this.promptLabel.string = `这个字的颜色是${ask.name}色吗？`;
        }
    }
}
