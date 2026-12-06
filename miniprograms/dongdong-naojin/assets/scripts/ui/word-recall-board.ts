import {
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    RichText,
    Sprite,
    SpriteFrame,
    tween,
    Tween,
    Vec3,
    view,
} from "cc";
import { addButton, addLabel, addNode, WHITE } from "./ui-builder.ts";
import { WordRecallGame } from "../mini-games/words/word-recall-game.ts";
import { ANIMAL_PORTRAITS } from "../data/animal-portraits.ts";

const STRIP_Y = 353;
const STRIP_HEIGHT = 72;
const CARD_HEIGHT = 190;
const CARD_Y = [192, -14, -220];
const COUNTER_Y = -363;
const SUBMIT_Y = -453;
const SUBMIT_HEIGHT = 112;
const MEMORY_CARD_HEIGHT = 230;
const ENTER_DURATION = 0.42;
const ENTER_STAGGER = 0.18;
const EXIT_DURATION = 0.48;
const RESULT_FEEDBACK_MS = 650;

const CARD_BORDER = new Color().fromHEX("#EFE3D2");
const STRIP_BG = new Color().fromHEX("#FFF1E3");
const STRIP_BORDER = new Color().fromHEX("#F3DCC2");
const ORANGE = new Color().fromHEX("#FF7A00");
const SELECTED_BG = new Color().fromHEX("#FFF1E3");
const INK = new Color().fromHEX("#1F1F1F");
const CORRECT = new Color().fromHEX("#1C9B64");
const CORRECT_BG = new Color().fromHEX("#EAF8F0");
const WRONG = new Color().fromHEX("#D94B3D");
const WRONG_BG = new Color().fromHEX("#FFF0ED");

interface CardRef {
    node: Node;
    graphics: Graphics;
    label: Label;
    badge: Node;
}

interface MemoryCardRef {
    node: Node;
    targetY: number;
}

export interface WordRecallBoardCallbacks {
    onSolved: () => void;
    onFailed: () => void;
}

type Phase = "entering" | "holding" | "exiting" | "recall" | "submitting";
type CardResult = "correct" | "wrong" | null;

export class WordRecallBoard {
    private readonly game: WordRecallGame;
    private readonly frames: ReadonlyMap<string, SpriteFrame>;
    private readonly callbacks: WordRecallBoardCallbacks;
    private readonly cards: CardRef[] = [];
    private readonly memoryCards: MemoryCardRef[] = [];
    private readonly selected = new Set<number>();
    private readonly animationTweens: Tween<Node>[] = [];
    private phase: Phase = "entering";
    private strip: RichText | null = null;
    private counter: RichText | null = null;
    private memoryLayer: Node | null = null;
    private optionLayer: Node | null = null;
    private submitButton: Node | null = null;
    private actionTimer: ReturnType<typeof setTimeout> | null = null;
    private boardWidth = 662;
    private cardWidth = 210;
    private cardGap = 16;
    private offscreenX = 620;
    private locked = false;
    private disposed = false;

    constructor(
        parent: Node,
        game: WordRecallGame,
        frames: ReadonlyMap<string, SpriteFrame>,
        callbacks: WordRecallBoardCallbacks,
    ) {
        this.game = game;
        this.frames = frames;
        this.callbacks = callbacks;
        this.boardWidth = Math.min(662, Math.max(320, view.getVisibleSize().width - 32));
        this.cardWidth = (this.boardWidth - 32) / 3;
        this.offscreenX = Math.max(620, view.getVisibleSize().width / 2 + 220);
        this.build(parent);
        this.renderMemorize();
    }

    dispose(): void {
        this.disposed = true;
        if (this.actionTimer !== null) clearTimeout(this.actionTimer);
        this.actionTimer = null;
        this.animationTweens.forEach((animation) => animation.stop());
        this.animationTweens.length = 0;
    }

    private build(parent: Node): void {
        const strip = addNode(parent, "word-strip", this.boardWidth, STRIP_HEIGHT, 0, STRIP_Y);
        const stripGraphics = strip.addComponent(Graphics);
        stripGraphics.fillColor = STRIP_BG;
        stripGraphics.strokeColor = STRIP_BORDER;
        stripGraphics.lineWidth = 2;
        stripGraphics.roundRect(
            -this.boardWidth / 2,
            -STRIP_HEIGHT / 2,
            this.boardWidth,
            STRIP_HEIGHT,
            36,
        );
        stripGraphics.fill();
        stripGraphics.stroke();
        this.strip = strip.addComponent(RichText);
        this.strip.horizontalAlign = HorizontalTextAlignment.CENTER;
        this.strip.fontSize = 32;
        this.strip.lineHeight = 40;

        this.memoryLayer = addNode(parent, "animal-memory-layer", 0, 0, 0, 0);
        this.optionLayer = addNode(parent, "word-option-layer", 0, 0, 0, 0);
        this.optionLayer.active = false;
        for (let index = 0; index < 9; index += 1) {
            const x = (index % 3 - 1) * (this.cardWidth + this.cardGap);
            const y = CARD_Y[Math.floor(index / 3)];
            const node = addNode(
                this.optionLayer,
                `word-card-${index}`,
                this.cardWidth,
                CARD_HEIGHT,
                x,
                y,
            );
            const graphics = node.addComponent(Graphics);
            const label = addLabel(node, "", 48, INK, 0, 0, {
                bold: true,
                width: this.cardWidth - 24,
                align: HorizontalTextAlignment.CENTER,
            });
            const badge = addNode(
                node,
                "badge",
                44,
                44,
                this.cardWidth / 2 - 30,
                CARD_HEIGHT / 2 - 30,
            );
            const badgeGraphics = badge.addComponent(Graphics);
            badgeGraphics.fillColor = ORANGE;
            badgeGraphics.circle(0, 0, 22);
            badgeGraphics.fill();
            badgeGraphics.strokeColor = WHITE;
            badgeGraphics.lineWidth = 4;
            badgeGraphics.lineCap = Graphics.LineCap.ROUND;
            badgeGraphics.moveTo(-10, 0);
            badgeGraphics.lineTo(-3, 7);
            badgeGraphics.lineTo(10, -7);
            badgeGraphics.stroke();
            badge.active = false;
            this.cards.push({ node, graphics, label, badge });
            node.on(Node.EventType.TOUCH_END, () => this.handleTap(index));
        }

        const counterNode = addNode(this.optionLayer, "word-counter", 0, 0, 0, COUNTER_Y);
        this.counter = counterNode.addComponent(RichText);
        this.counter.horizontalAlign = HorizontalTextAlignment.CENTER;
        this.counter.fontSize = 30;
        this.counter.lineHeight = 38;

        this.submitButton = addButton(
            this.optionLayer,
            "word-submit",
            this.boardWidth,
            SUBMIT_HEIGHT,
            0,
            SUBMIT_Y,
            {
                radius: 28,
                fill: ORANGE,
                onPress: () => this.handleSubmit(),
            },
        );
        addLabel(this.submitButton, "确认提交", 48, WHITE, 0, 0, { bold: true });
    }

    private renderMemorize(): void {
        this.phase = "entering";
        const words = this.game.getWords();
        if (this.strip !== null) {
            this.strip.string = "<color=#FF7A00><b>第 1 步</b></color>  <color=#1F1F1F>记住飞入的动物</color>";
        }
        const positions = this.memoryPositions(words.length);
        const entryTimeline = ENTER_DURATION + (words.length - 1) * ENTER_STAGGER;
        const holdDuration = Math.max(0.6, this.game.getMemorizeMs() / 1000 - entryTimeline);
        words.forEach((word, index) => {
            const position = positions[index];
            const card = this.createMemoryCard(word, position.x, position.y);
            this.memoryCards.push(card);
            card.node.setPosition(this.offscreenX, position.y, 0);
            let animation = tween(card.node)
                .delay(index * ENTER_STAGGER)
                .to(
                    ENTER_DURATION,
                    { position: new Vec3(position.x, position.y, 0) },
                    { easing: "quadOut" },
                );
            if (index === words.length - 1) {
                animation = animation
                    .call(() => {
                        if (!this.disposed) this.phase = "holding";
                    })
                    .delay(holdDuration)
                    .call(() => this.exitMemoryCards());
            }
            this.animationTweens.push(animation.start());
        });
    }

    private createMemoryCard(word: string, x: number, y: number): MemoryCardRef {
        const portrait = ANIMAL_PORTRAITS.find((item) => item.name === word);
        if (portrait === undefined) throw new Error(`animal portrait missing: ${word}`);
        const frame = this.frames.get(portrait.id);
        if (frame === undefined) throw new Error(`animal frame missing: ${portrait.id}`);
        const width = Math.min(200, (this.boardWidth - 24) / 3);
        const node = addNode(
            this.memoryLayer as Node,
            `memory-animal-${portrait.id}`,
            width,
            MEMORY_CARD_HEIGHT,
            x,
            y,
        );
        const graphics = node.addComponent(Graphics);
        graphics.fillColor = WHITE;
        graphics.strokeColor = CARD_BORDER;
        graphics.lineWidth = 2;
        graphics.roundRect(-width / 2, -MEMORY_CARD_HEIGHT / 2, width, MEMORY_CARD_HEIGHT, 24);
        graphics.fill();
        graphics.stroke();
        const iconSize = Math.min(150, width * 0.78);
        const icon = addNode(node, `animal-${portrait.id}`, iconSize, iconSize, 0, 0);
        const sprite = icon.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;
        return { node, targetY: y };
    }

    private memoryPositions(count: number): { x: number; y: number }[] {
        const width = Math.min(200, (this.boardWidth - 24) / 3);
        const step = width + 12;
        if (count <= 3) {
            return Array.from({ length: count }, (_, index) => ({
                x: (index - (count - 1) / 2) * step,
                y: 80,
            }));
        }
        const positions: { x: number; y: number }[] = [];
        for (let index = 0; index < count; index += 1) {
            const row = index < 3 ? 0 : 1;
            const rowCount = row === 0 ? 3 : count - 3;
            const rowIndex = row === 0 ? index : index - 3;
            positions.push({
                x: (rowIndex - (rowCount - 1) / 2) * step,
                y: row === 0 ? 160 : -100,
            });
        }
        return positions;
    }

    private exitMemoryCards(): void {
        if (this.disposed || this.phase !== "holding") return;
        this.phase = "exiting";
        let exitedCount = 0;
        this.memoryCards.forEach((card) => {
            const animation = tween(card.node)
                .to(
                    EXIT_DURATION,
                    { position: new Vec3(this.offscreenX, card.targetY, 0) },
                    { easing: "quadIn" },
                )
                .call(() => {
                    exitedCount += 1;
                    if (exitedCount === this.memoryCards.length) this.renderRecall();
                })
                .start();
            this.animationTweens.push(animation);
        });
    }

    private renderRecall(): void {
        if (this.disposed) return;
        this.phase = "recall";
        this.game.beginRecall();
        this.selected.clear();
        if (this.memoryLayer !== null) this.memoryLayer.active = false;
        if (this.optionLayer !== null) this.optionLayer.active = true;
        const options = this.game.getOptions();
        if (this.strip !== null) {
            this.strip.string = "<color=#FF7A00><b>第 2 步</b></color>  <color=#1F1F1F>勾出刚才飞过的动物</color>";
        }
        this.cards.forEach((card, index) => {
            if (index < options.length) {
                const option = options[index];
                card.node.active = true;
                card.label.string = option;
                card.label.fontSize = Math.min(48, (this.cardWidth - 24) / option.length);
                card.badge.active = false;
                this.paintCard(card, false);
            } else {
                card.node.active = false;
            }
        });
        this.refreshCounter();
    }

    private handleTap(index: number): void {
        if (this.disposed || this.locked || this.phase !== "recall") return;
        const options = this.game.getOptions();
        if (index >= options.length) return;
        if (this.selected.has(index)) {
            this.selected.delete(index);
        } else {
            if (this.selected.size >= this.game.getWordCount()) {
                if (this.counter !== null) {
                    this.counter.string = `<color=#D94B3D>最多选择 ${this.game.getWordCount()} 个，可再次点击取消</color>`;
                }
                return;
            }
            this.selected.add(index);
        }
        const card = this.cards[index];
        if (card !== undefined) {
            card.badge.active = this.selected.has(index);
            this.paintCard(card, this.selected.has(index));
        }
        this.refreshCounter();
    }

    private refreshCounter(): void {
        if (this.counter === null) return;
        this.counter.string = `<color=#7A6A57>已选 </color><b><color=#FF7A00>${this.selected.size}</color></b><color=#7A6A57> / ${this.game.getWordCount()} 个</color>`;
    }

    private handleSubmit(): void {
        if (this.disposed || this.locked || this.phase !== "recall") return;
        const options = this.game.getOptions();
        const chosen = Array.from(this.selected).map((index) => options[index]);
        const outcome = this.game.submit(chosen);
        if (outcome === "ignored") return;
        this.locked = true;
        this.phase = "submitting";
        this.paintSubmitResult(outcome === "correct");
        this.actionTimer = setTimeout(() => {
            this.actionTimer = null;
            if (this.disposed) return;
            if (outcome === "correct") this.callbacks.onSolved();
            else this.callbacks.onFailed();
        }, RESULT_FEEDBACK_MS);
    }

    private paintSubmitResult(correct: boolean): void {
        const options = this.game.getOptions();
        const targets = new Set(this.game.getWords());
        if (this.strip !== null) {
            this.strip.string = correct
                ? "<color=#1C9B64><b>全部选对，记得真清楚！</b></color>"
                : "<color=#D94B3D><b>有漏选或选错，看看正确答案</b></color>";
        }
        this.cards.forEach((card, index) => {
            if (!card.node.active) return;
            const option = options[index];
            if (targets.has(option)) {
                card.badge.active = false;
                this.paintCard(card, false, "correct");
            } else if (this.selected.has(index)) {
                card.badge.active = false;
                this.paintCard(card, false, "wrong");
            }
        });
    }

    private paintCard(card: CardRef, selected: boolean, result: CardResult = null): void {
        card.graphics.clear();
        if (result === "correct") {
            card.graphics.fillColor = CORRECT_BG;
            card.graphics.strokeColor = CORRECT;
            card.graphics.lineWidth = 4;
        } else if (result === "wrong") {
            card.graphics.fillColor = WRONG_BG;
            card.graphics.strokeColor = WRONG;
            card.graphics.lineWidth = 4;
        } else if (selected) {
            card.graphics.fillColor = SELECTED_BG;
            card.graphics.strokeColor = ORANGE;
            card.graphics.lineWidth = 3;
        } else {
            card.graphics.fillColor = WHITE;
            card.graphics.strokeColor = CARD_BORDER;
            card.graphics.lineWidth = 2;
        }
        card.graphics.roundRect(
            -this.cardWidth / 2,
            -CARD_HEIGHT / 2,
            this.cardWidth,
            CARD_HEIGHT,
            24,
        );
        card.graphics.fill();
        card.graphics.stroke();
        card.label.color = INK;
    }
}
