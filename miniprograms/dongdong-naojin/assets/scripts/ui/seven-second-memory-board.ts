import {
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    Sprite,
    SpriteFrame,
    view,
} from "cc";
import {
    SevenSecondMemoryGame,
    type SevenSecondMemoryPhase,
} from "../mini-games/seven-second-memory/seven-second-memory-game.ts";
import { computePageScale, PAGE_CONTENT_WIDTH } from "./dialog-fit.ts";
import { addButton, addLabel, addNode, WHITE } from "./ui-builder.ts";

const TITLE_Y = 280;
export const SEVEN_SECOND_MEMORY_IMAGE_TOP_Y = 220;
const COUNTDOWN_Y = 45;
const QUESTION_Y = 180;
const OPTION_WIDTH = 306;
const OPTION_HEIGHT = 132;
const OPTION_POSITIONS = [
    { x: -165, y: 20 },
    { x: 165, y: 20 },
    { x: -165, y: -140 },
    { x: 165, y: -140 },
] as const;
const FEEDBACK_Y = -280;

const INK = new Color().fromHEX("#1F1F1F");
const MUTED = new Color().fromHEX("#7A6A57");
const ORANGE = new Color().fromHEX("#FF7A00");
const BORDER = new Color().fromHEX("#E3D3BE");
const CORRECT = new Color().fromHEX("#1C9B64");
const CORRECT_BG = new Color().fromHEX("#EAF8F0");
const WRONG = new Color().fromHEX("#D94B3D");
const WRONG_BG = new Color().fromHEX("#FFF0ED");

interface OptionRef {
    graphics: Graphics;
    label: Label;
    value: string;
}

export interface SevenSecondMemoryBoardCallbacks {
    onPhaseChange: (
        phase: SevenSecondMemoryPhase,
        limitMs: number,
        questionIndex: number,
    ) => void;
}

export class SevenSecondMemoryBoard {
    private readonly game: SevenSecondMemoryGame;
    private readonly callbacks: SevenSecondMemoryBoardCallbacks;
    private readonly options: OptionRef[] = [];
    private readonly countdownLayer: Node;
    private readonly previewLayer: Node;
    private readonly questionLayer: Node;
    private readonly title: Label;
    private readonly countdown: Label;
    private readonly progress: Label;
    private readonly question: Label;
    private readonly feedback: Label;
    private renderedPhase: SevenSecondMemoryPhase | null = null;
    private renderedQuestionIndex = -1;
    private selectedChoice: string | null = null;
    private disposed = false;

    constructor(
        parent: Node,
        game: SevenSecondMemoryGame,
        frame: SpriteFrame,
        callbacks: SevenSecondMemoryBoardCallbacks,
        maxImageHeight?: number,
    ) {
        this.game = game;
        this.callbacks = callbacks;
        this.title = addLabel(parent, "", 36, MUTED, 0, TITLE_Y, {
            width: 620,
            bold: true,
            align: HorizontalTextAlignment.CENTER,
        });

        this.countdownLayer = addNode(parent, "memory-countdown", 0, 0, 0, 0);
        this.countdown = addLabel(
            this.countdownLayer,
            "3",
            160,
            ORANGE,
            0,
            COUNTDOWN_Y,
            { bold: true },
        );
        addLabel(
            this.countdownLayer,
            "秒后仔细看图\n记住细节画面",
            64,
            INK,
            0,
            -150,
            {
                width: 400,
                height: 180,
                align: HorizontalTextAlignment.CENTER,
            },
        );

        this.previewLayer = addNode(parent, "memory-preview", 0, 0, 0, 0);
        const visible = view.getVisibleSize();
        const pageScale = computePageScale(PAGE_CONTENT_WIDTH, visible.width);
        const fullWidth = visible.width / pageScale;
        let imageWidth = fullWidth;
        let imageHeight = (fullWidth * frame.height) / frame.width;
        if (
            maxImageHeight !== undefined &&
            maxImageHeight > 0 &&
            imageHeight > maxImageHeight
        ) {
            imageHeight = maxImageHeight;
            imageWidth = (imageHeight * frame.width) / frame.height;
        }
        const image = addNode(
            this.previewLayer,
            "memory-image",
            imageWidth,
            imageHeight,
            0,
            SEVEN_SECOND_MEMORY_IMAGE_TOP_Y - imageHeight / 2,
        );
        const sprite = image.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;

        this.questionLayer = addNode(parent, "memory-questions", 0, 0, 0, 0);
        this.progress = addLabel(
            this.questionLayer,
            "",
            32,
            ORANGE,
            0,
            TITLE_Y,
            { width: 400, bold: true, align: HorizontalTextAlignment.CENTER },
        );
        this.question = addLabel(
            this.questionLayer,
            "",
            40,
            INK,
            0,
            QUESTION_Y,
            {
                width: 610,
                height: 150,
                lineHeight: 50,
                bold: true,
                align: HorizontalTextAlignment.CENTER,
            },
        );
        OPTION_POSITIONS.forEach((position, index) => {
            const node = addButton(
                this.questionLayer,
                `memory-option-${index}`,
                OPTION_WIDTH,
                OPTION_HEIGHT,
                position.x,
                position.y,
                {
                    radius: 24,
                    fill: WHITE,
                    stroke: BORDER,
                    strokeWidth: 2,
                    onPress: () => this.handlePick(index),
                },
            );
            const label = addLabel(node, "", 40, INK, 0, 0, {
                width: OPTION_WIDTH - 32,
                height: 104,
                lineHeight: 52,
                bold: true,
                align: HorizontalTextAlignment.CENTER,
            });
            this.options.push({
                graphics: node.getComponent(Graphics) as Graphics,
                label,
                value: "",
            });
        });
        this.feedback = addLabel(
            this.questionLayer,
            "",
            32,
            MUTED,
            0,
            FEEDBACK_Y,
            {
                width: 630,
                height: 88,
                lineHeight: 44,
                bold: true,
                align: HorizontalTextAlignment.CENTER,
            },
        );
        this.update();
    }

    update(): void {
        if (this.disposed) return;
        const phase = this.game.getPhase();
        const questionIndex = this.game.getQuestionIndex();
        const changed =
            phase !== this.renderedPhase ||
            (phase === "question" &&
                questionIndex !== this.renderedQuestionIndex);
        if (changed) {
            this.renderedPhase = phase;
            this.renderedQuestionIndex = questionIndex;
            if (phase === "feedback") {
                this.showLayers(false, false, true);
                this.title.string = "";
                this.progress.string = "本题结果";
                this.paintFeedback();
            } else {
                this.renderPhase(phase);
            }
            if (phase !== "complete" && phase !== "idle") {
                this.callbacks.onPhaseChange(
                    phase,
                    this.game.getPhaseLimitMs(),
                    questionIndex,
                );
            }
        }
        if (phase === "countdown") {
            this.countdown.string = String(
                Math.max(1, Math.ceil(this.game.getRemainingMs() / 1000)),
            );
        }
    }

    dispose(): void {
        this.disposed = true;
    }

    private renderPhase(phase: SevenSecondMemoryPhase): void {
        this.showLayers(
            phase === "countdown",
            phase === "preview",
            phase === "question",
        );
        if (phase === "countdown") {
            this.title.string = "准备开始";
        } else if (phase === "preview") {
            this.title.string = "仔细看图，记住画面细节";
        } else if (phase === "question") {
            this.title.string = "";
            this.renderQuestion();
        } else if (phase === "complete") {
            this.title.string = "";
        }
    }

    private showLayers(
        countdown: boolean,
        preview: boolean,
        question: boolean,
    ): void {
        this.countdownLayer.active = countdown;
        this.previewLayer.active = preview;
        this.questionLayer.active = question;
    }

    private renderQuestion(): void {
        const question = this.game.getQuestion();
        if (question === null) return;
        this.selectedChoice = null;
        this.progress.string = `第 ${this.game.getQuestionIndex() + 1} / 5 题`;
        this.question.string = question.prompt;
        this.feedback.string = "";
        this.options.forEach((option, index) => {
            option.value = question.options[index] ?? "";
            option.label.string = option.value;
            this.paintOption(option, "normal");
        });
    }

    private handlePick(index: number): void {
        if (
            this.disposed ||
            this.game.getPhase() !== "question" ||
            this.renderedPhase !== "question"
        ) {
            return;
        }
        const option = this.options[index];
        if (option === undefined) return;
        this.selectedChoice = option.value;
        const outcome = this.game.answer(option.value);
        if (outcome === "ignored") {
            this.selectedChoice = null;
        }
        this.update();
    }

    private paintFeedback(): void {
        const question = this.game.getQuestion();
        const result = this.game.getQuestionResult();
        if (question === null || result === null) return;
        this.options.forEach((option) => {
            if (option.value === question.answer) {
                this.paintOption(option, "correct");
            } else if (
                result === "wrong" &&
                option.value === this.selectedChoice
            ) {
                this.paintOption(option, "wrong");
            }
        });
        if (result === "correct") {
            this.feedback.string = "回答正确";
            this.feedback.color = CORRECT;
        } else {
            const reason = result === "timeout" ? "时间到" : "本题答错";
            this.feedback.string = `${reason}，正确答案：${question.answer}`;
            this.feedback.color = WRONG;
        }
    }

    private paintOption(
        option: OptionRef,
        state: "normal" | "correct" | "wrong",
    ): void {
        const graphics = option.graphics;
        graphics.clear();
        graphics.fillColor =
            state === "correct"
                ? CORRECT_BG
                : state === "wrong"
                  ? WRONG_BG
                  : WHITE;
        graphics.strokeColor =
            state === "correct" ? CORRECT : state === "wrong" ? WRONG : BORDER;
        graphics.lineWidth = state === "normal" ? 2 : 4;
        graphics.roundRect(
            -OPTION_WIDTH / 2,
            -OPTION_HEIGHT / 2,
            OPTION_WIDTH,
            OPTION_HEIGHT,
            24,
        );
        graphics.fill();
        graphics.stroke();
    }
}
