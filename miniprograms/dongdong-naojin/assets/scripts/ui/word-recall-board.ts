import {
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    RichText,
} from "cc";
import { addButton, addLabel, addNode, WHITE } from "./ui-builder.ts";
import { WordRecallGame } from "../mini-games/words/word-recall-game.ts";

const STRIP_Y = 353;
const STRIP_WIDTH = 662;
const STRIP_HEIGHT = 72;
const CARD_WIDTH = 210;
const CARD_HEIGHT = 190;
const CARD_X = [-226, 0, 226];
const CARD_Y = [192, -14, -220];
const COUNTER_Y = -363;
const SUBMIT_Y = -453;
const SUBMIT_WIDTH = 662;
const SUBMIT_HEIGHT = 112;

const CARD_BORDER = new Color().fromHEX("#EFE3D2");
const STRIP_BG = new Color().fromHEX("#FFF1E3");
const STRIP_BORDER = new Color().fromHEX("#F3DCC2");
const ORANGE = new Color().fromHEX("#FF7A00");
const SELECTED_BG = new Color().fromHEX("#FFF1E3");
const INK = new Color().fromHEX("#1F1F1F");

interface CardRef {
    node: Node;
    graphics: Graphics;
    label: Label;
    badge: Node;
}

export interface WordRecallBoardCallbacks {
    onSolved: () => void;
    onFailed: () => void;
}

type Phase = "memorize" | "recall";

export class WordRecallBoard {
    private readonly game: WordRecallGame;
    private readonly callbacks: WordRecallBoardCallbacks;
    private readonly cards: CardRef[] = [];
    private readonly selected = new Set<number>();
    private phase: Phase = "memorize";
    private strip: RichText | null = null;
    private counter: RichText | null = null;
    private submitButton: Node | null = null;
    private pollTimer: ReturnType<typeof setInterval> | null = null;
    private actionTimer: ReturnType<typeof setTimeout> | null = null;
    private locked = false;
    private disposed = false;

    constructor(parent: Node, game: WordRecallGame, callbacks: WordRecallBoardCallbacks) {
        this.game = game;
        this.callbacks = callbacks;
        this.build(parent);
        this.renderMemorize();
        this.pollTimer = setInterval(() => this.checkPhase(), 200);
    }

    dispose(): void {
        this.disposed = true;
        if (this.pollTimer !== null) clearInterval(this.pollTimer);
        if (this.actionTimer !== null) clearTimeout(this.actionTimer);
    }

    private build(parent: Node): void {
        const strip = addNode(parent, "word-strip", STRIP_WIDTH, STRIP_HEIGHT, 0, STRIP_Y);
        const stripGraphics = strip.addComponent(Graphics);
        stripGraphics.fillColor = STRIP_BG;
        stripGraphics.strokeColor = STRIP_BORDER;
        stripGraphics.lineWidth = 2;
        stripGraphics.roundRect(-STRIP_WIDTH / 2, -STRIP_HEIGHT / 2, STRIP_WIDTH, STRIP_HEIGHT, 36);
        stripGraphics.fill();
        stripGraphics.stroke();
        this.strip = strip.addComponent(RichText);
        this.strip.horizontalAlign = HorizontalTextAlignment.CENTER;
        this.strip.fontSize = 32;
        this.strip.lineHeight = 40;

        for (let index = 0; index < CARD_X.length * CARD_Y.length; index += 1) {
            const x = CARD_X[index % CARD_X.length];
            const y = CARD_Y[Math.floor(index / CARD_X.length)];
            const node = addNode(parent, `word-card-${index}`, CARD_WIDTH, CARD_HEIGHT, x, y);
            const graphics = node.addComponent(Graphics);
            const label = addLabel(node, "", 54, INK, 0, 0, { bold: true, width: 180 });
            const badge = addNode(node, "badge", 44, 44, 75, 65);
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

        const counterNode = addNode(parent, "word-counter", 0, 0, 0, COUNTER_Y);
        this.counter = counterNode.addComponent(RichText);
        this.counter.horizontalAlign = HorizontalTextAlignment.CENTER;
        this.counter.fontSize = 30;
        this.counter.lineHeight = 38;

        this.submitButton = addButton(parent, "word-submit", SUBMIT_WIDTH, SUBMIT_HEIGHT, 0, SUBMIT_Y, {
            radius: 28,
            fill: ORANGE,
            onPress: () => this.handleSubmit(),
        });
        addLabel(this.submitButton, "确认提交", 48, WHITE, 0, 0, { bold: true });
    }

    private checkPhase(): void {
        if (this.disposed || this.phase !== "memorize") return;
        if (!this.game.isMemorizing()) this.renderRecall();
    }

    private renderMemorize(): void {
        this.phase = "memorize";
        const words = this.game.getWords();
        if (this.strip !== null) {
            this.strip.string = "<color=#FF7A00><b>第 1 步</b></color>  记住这些词";
        }
        if (this.counter !== null) this.counter.node.active = false;
        if (this.submitButton !== null) this.submitButton.active = false;
        this.cards.forEach((card, index) => {
            if (index < words.length) {
                card.node.active = true;
                card.label.string = words[index];
                card.badge.active = false;
                this.paintCard(card, false);
            } else {
                card.node.active = false;
            }
        });
    }

    private renderRecall(): void {
        this.phase = "recall";
        this.selected.clear();
        const options = this.game.getOptions();
        if (this.strip !== null) {
            this.strip.string = "<color=#FF7A00><b>第 2 步</b></color>  勾出刚才出现过的词";
        }
        if (this.counter !== null) this.counter.node.active = true;
        if (this.submitButton !== null) this.submitButton.active = true;
        this.cards.forEach((card, index) => {
            if (index < options.length) {
                card.node.active = true;
                card.label.string = options[index];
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
            if (this.selected.size >= this.game.getWordCount()) return;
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
        this.actionTimer = setTimeout(() => {
            this.actionTimer = null;
            if (this.disposed) return;
            if (outcome === "correct") this.callbacks.onSolved();
            else this.callbacks.onFailed();
        }, 260);
    }

    private paintCard(card: CardRef, selected: boolean): void {
        card.graphics.clear();
        if (selected) {
            card.graphics.fillColor = SELECTED_BG;
            card.graphics.strokeColor = ORANGE;
            card.graphics.lineWidth = 3;
        } else {
            card.graphics.fillColor = WHITE;
            card.graphics.strokeColor = CARD_BORDER;
            card.graphics.lineWidth = 2;
        }
        card.graphics.roundRect(
            -CARD_WIDTH / 2,
            -CARD_HEIGHT / 2,
            CARD_WIDTH,
            CARD_HEIGHT,
            24,
        );
        card.graphics.fill();
        card.graphics.stroke();
        card.label.color = INK;
    }
}
