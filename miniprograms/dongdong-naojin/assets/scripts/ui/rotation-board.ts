import {
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    Vec3,
    tween,
} from "cc";
import { addButton, addLabel, addNode, WHITE } from "./ui-builder.ts";
import { RotationGame } from "../mini-games/rotation/rotation-game.ts";
import type { Direction } from "../mini-games/rotation/rotation-questions.ts";

const INSTRUCTION_Y = 300;
const INSTRUCTION_WIDTH = 480;
const INSTRUCTION_HEIGHT = 76;
const CIRCLE_Y = 110;
const CIRCLE_RADIUS = 160;
const FEEDBACK_Y = -70;
const BUTTON_WIDTH = 190;
const BUTTON_HEIGHT = 104;
const SLOT_POSITIONS = [
    { x: 0, y: -160 },
    { x: -190, y: -270 },
    { x: 190, y: -270 },
    { x: 0, y: -380 },
] as const;

const ORANGE = new Color().fromHEX("#FF7A00");
const INK = new Color().fromHEX("#1F1F1F");
const MUTED = new Color().fromHEX("#7A6A57");
const CARD_BORDER = new Color().fromHEX("#EFE3D2");
const PROMPT_BG = new Color().fromHEX("#FFF1E3");
const PROMPT_BORDER = new Color().fromHEX("#F3DCC2");
const PROMPT_TITLE = new Color().fromHEX("#B26B00");
const CORRECT = new Color().fromHEX("#1C9B64");
const WRONG = new Color().fromHEX("#D94B3D");
const CIRCLE_BG = new Color().fromHEX("#FFFDFA");

interface SlotRef {
    node: Node;
    arrow: Node;
    direction: Direction;
}

export interface RotationBoardCallbacks {
    onSolved: () => void;
    onFailed: () => void;
}

export class RotationBoard {
    private readonly game: RotationGame;
    private readonly callbacks: RotationBoardCallbacks;
    private readonly slots: SlotRef[] = [];
    private instruction: Label | null = null;
    private feedback: Label | null = null;
    private startArrow: Node | null = null;
    private circle: Node | null = null;
    private timer: ReturnType<typeof setTimeout> | null = null;
    private locked = false;
    private disposed = false;

    constructor(
        parent: Node,
        game: RotationGame,
        callbacks: RotationBoardCallbacks,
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
        const chip = addNode(
            parent,
            "rotation-instruction",
            INSTRUCTION_WIDTH,
            INSTRUCTION_HEIGHT,
            0,
            INSTRUCTION_Y,
        );
        const chipGraphics = chip.addComponent(Graphics);
        chipGraphics.fillColor = PROMPT_BG;
        chipGraphics.strokeColor = PROMPT_BORDER;
        chipGraphics.lineWidth = 2;
        chipGraphics.roundRect(
            -INSTRUCTION_WIDTH / 2,
            -INSTRUCTION_HEIGHT / 2,
            INSTRUCTION_WIDTH,
            INSTRUCTION_HEIGHT,
            38,
        );
        chipGraphics.fill();
        chipGraphics.stroke();
        this.instruction = addLabel(chip, "", 40, PROMPT_TITLE, 0, 0, {
            bold: true,
            width: INSTRUCTION_WIDTH - 40,
            align: HorizontalTextAlignment.CENTER,
        });

        const circle = addNode(parent, "rotation-circle", 0, 0, 0, CIRCLE_Y);
        const circleGraphics = circle.addComponent(Graphics);
        circleGraphics.fillColor = CIRCLE_BG;
        circleGraphics.strokeColor = PROMPT_BORDER;
        circleGraphics.lineWidth = 4;
        circleGraphics.circle(0, 0, CIRCLE_RADIUS);
        circleGraphics.fill();
        circleGraphics.stroke();
        circleGraphics.strokeColor = new Color(255, 122, 0, 40);
        circleGraphics.lineWidth = 2;
        circleGraphics.circle(0, 0, CIRCLE_RADIUS - 18);
        circleGraphics.stroke();
        this.circle = circle;

        this.startArrow = addNode(circle, "rotation-arrow", 140, 140, 0, 0);
        const arrowGraphics = this.startArrow.addComponent(Graphics);
        arrowGraphics.fillColor = ORANGE;
        drawArrow(arrowGraphics, 140);

        this.feedback = addLabel(parent, "", 34, MUTED, 0, FEEDBACK_Y, {
            width: 520,
            bold: true,
        });

        SLOT_POSITIONS.forEach((position, index) => {
            const node = addButton(
                parent,
                `rotation-option-${index}`,
                BUTTON_WIDTH,
                BUTTON_HEIGHT,
                position.x,
                position.y,
                {
                    radius: 24,
                    fill: WHITE,
                    stroke: CARD_BORDER,
                    strokeWidth: 3,
                    onPress: () => this.handlePick(index),
                },
            );
            const arrow = addNode(node, `option-arrow-${index}`, 84, 84, 0, 0);
            const graphics = arrow.addComponent(Graphics);
            graphics.fillColor = INK;
            drawArrow(graphics, 84);
            this.slots.push({ node, arrow, direction: 0 });
        });
    }

    private render(): void {
        const question = this.game.getQuestion();
        if (question === null) return;
        const turnText = question.turn === "cw" ? "顺向" : "逆向";
        if (this.instruction !== null) {
            this.instruction.string = `${turnText}旋转 ${question.degrees}°`;
        }
        if (this.startArrow !== null) {
            this.startArrow.angle = -90 * question.start;
        }
        if (this.feedback !== null) {
            this.feedback.string = `第 ${this.game.getCorrectCount() + 1} / ${this.game.getQuestionCount()} 题`;
            this.feedback.color = MUTED;
        }
        this.slots.forEach((slot, index) => {
            const direction = question.options[index] ?? 0;
            slot.direction = direction;
            slot.arrow.angle = -90 * direction;
        });
    }

    private handlePick(index: number): void {
        if (this.disposed || this.locked) return;
        const slot = this.slots[index];
        if (slot === undefined) return;
        const outcome = this.game.answer(slot.direction);
        if (outcome === "ignored") return;
        this.locked = true;
        if (outcome === "correct") {
            if (this.feedback !== null) {
                this.feedback.string = "答对了！";
                this.feedback.color = CORRECT;
            }
            if (this.game.isSolved()) {
                this.schedule(() => this.callbacks.onSolved(), 320);
                return;
            }
            this.schedule(() => {
                this.locked = false;
                this.render();
            }, 380);
            return;
        }
        if (this.feedback !== null) {
            this.feedback.string = "答错了，下次再试";
            this.feedback.color = WRONG;
        }
        const circle = this.circle;
        if (circle !== null) {
            tween(circle)
                .to(0.06, { position: new Vec3(8, CIRCLE_Y, 0) })
                .to(0.06, { position: new Vec3(-8, CIRCLE_Y, 0) })
                .to(0.06, { position: new Vec3(0, CIRCLE_Y, 0) })
                .start();
        }
        this.schedule(() => this.callbacks.onFailed(), 500);
    }

    private schedule(action: () => void, delayMs: number): void {
        this.timer = setTimeout(() => {
            this.timer = null;
            if (!this.disposed) action();
        }, delayMs);
    }
}

function drawArrow(graphics: Graphics, size: number): void {
    const half = size / 2;
    const shaftHalf = size * 0.12;
    const headHalf = size * 0.3;
    const headBase = size * 0.04;
    graphics.moveTo(0, half);
    graphics.lineTo(-headHalf, headBase);
    graphics.lineTo(-shaftHalf, headBase);
    graphics.lineTo(-shaftHalf, -half);
    graphics.lineTo(shaftHalf, -half);
    graphics.lineTo(shaftHalf, headBase);
    graphics.lineTo(headHalf, headBase);
    graphics.close();
    graphics.fill();
}
