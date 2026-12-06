import {
    Color,
    Graphics,
    Label,
    Node,
    Rect,
    resources,
    Size,
    Sprite,
    SpriteFrame,
    Texture2D,
    tween,
    Vec3,
    view,
} from "cc";
import { addLabel, addNode, addPressFeedback, BAR_BORDER, GREEN, WHITE } from "./ui-builder.ts";
import { FLIP_BACK_DELAY_MS, MemoryFlipGame } from "../mini-games/memory-flip/memory-flip-game.ts";
import { FLIP_PATTERNS } from "../mini-games/memory-flip/deck.ts";
import type { FlipAtlasId } from "../mini-games/memory-flip/deck.ts";

const PLACEHOLDER = new Color().fromHEX("#C9B69C");

const BOARD_INNER_WIDTH = 606;
const BOARD_INNER_HEIGHT = 632;
const CARD_GAP = 16;
const CARD_MAX_SIZE = 240;
const ICON_MAX_RATIO = 0.78;

interface CardRef {
    index: number;
    node: Node;
    graphics: Graphics;
    backLabel: Label;
    icon: Node;
    check: Node;
    size: number;
    baseX: number;
    baseY: number;
}

function loadAtlas(atlas: FlipAtlasId): Promise<Texture2D> {
    return new Promise((resolve, reject) => {
        resources.load(`memory-flip/${atlas}/texture`, Texture2D, (error, texture) => {
            if (error) {
                reject(error);
                return;
            }
            resolve(texture);
        });
    });
}

export async function loadMemoryFlipFrames(): Promise<ReadonlyMap<string, SpriteFrame>> {
    const [fourLegTexture, zeroLegTexture] = await Promise.all([
        loadAtlas("4leg"),
        loadAtlas("0leg"),
    ]);
    const textures: Record<FlipAtlasId, Texture2D> = {
        "4leg": fourLegTexture,
        "0leg": zeroLegTexture,
    };
    const frames = new Map<string, SpriteFrame>();
    FLIP_PATTERNS.forEach((pattern) => {
        const { width, height } = pattern.rect;
        const frame = new SpriteFrame(`memory-flip-${pattern.id}`);
        frame.reset({
            texture: textures[pattern.atlas],
            rect: new Rect(pattern.rect.x, pattern.rect.y, width, height),
            originalSize: new Size(width, height),
        });
        frames.set(pattern.id, frame);
    });
    return frames;
}

export interface BoardCallbacks {
    onStatus: (text: string) => void;
    onSolved: () => void;
}

export class MemoryFlipBoard {
    private readonly game: MemoryFlipGame;
    private readonly deck: readonly string[];
    private readonly frames: ReadonlyMap<string, SpriteFrame>;
    private readonly callbacks: BoardCallbacks;
    private readonly cards: CardRef[] = [];
    private readonly matched = new Set<number>();
    private pendingIndex: number | null = null;
    private concealTimer: ReturnType<typeof setTimeout> | null = null;
    private disposed = false;

    constructor(
        parent: Node,
        game: MemoryFlipGame,
        deck: readonly string[],
        frames: ReadonlyMap<string, SpriteFrame>,
        rows: number,
        cols: number,
        callbacks: BoardCallbacks,
    ) {
        this.game = game;
        this.deck = deck;
        this.frames = frames;
        this.callbacks = callbacks;
        this.build(parent, rows, cols);
    }

    dispose(): void {
        this.disposed = true;
        if (this.concealTimer !== null) {
            clearTimeout(this.concealTimer);
            this.concealTimer = null;
        }
    }

    private build(parent: Node, rows: number, cols: number): void {
        const availableWidth = Math.min(
            BOARD_INNER_WIDTH,
            view.getVisibleSize().width - CARD_GAP * 2,
        );
        const size = Math.min(
            (availableWidth - CARD_GAP * (cols - 1)) / cols,
            (BOARD_INNER_HEIGHT - CARD_GAP * (rows - 1)) / rows,
            CARD_MAX_SIZE,
        );
        const step = size + CARD_GAP;
        this.deck.forEach((_, index) => {
            const row = Math.floor(index / cols);
            const col = index % cols;
            const x = (col - (cols - 1) / 2) * step;
            const y = ((rows - 1) / 2 - row) * step;
            this.cards.push(this.createCard(parent, index, size, x, y));
        });
    }

    private createCard(
        parent: Node,
        index: number,
        size: number,
        x: number,
        y: number,
    ): CardRef {
        const node = addNode(parent, `card-${index}`, size, size, x, y);
        const graphics = node.addComponent(Graphics);
        const patternId = this.deck[index];
        const frame = patternId === undefined ? undefined : this.frames.get(patternId);
        if (frame === undefined) throw new Error(`animal frame missing: ${patternId ?? index}`);
        const maxIconSize = size * ICON_MAX_RATIO;
        const { width, height } = frame.rect;
        const scale = Math.min(maxIconSize / width, maxIconSize / height);
        const icon = addNode(
            node,
            `animal-${patternId}`,
            width * scale,
            height * scale,
            0,
            0,
        );
        const sprite = icon.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;
        const backLabel = addLabel(node, "?", size * 0.38, PLACEHOLDER, 0, 0);
        const check = addLabel(node, "✓", 28, GREEN, size / 2 - 24, size / 2 - 24).node;
        check.active = false;
        const card: CardRef = {
            index,
            node,
            graphics,
            backLabel,
            icon,
            check,
            size,
            baseX: x,
            baseY: y,
        };
        this.renderCard(card);
        addPressFeedback(node, () => this.handleTap(index));
        return card;
    }

    private handleTap(index: number): void {
        if (this.disposed) return;
        const outcome = this.game.flip(index);
        if (outcome === "ignored") return;
        const card = this.cards[index];
        if (card !== undefined) {
            this.renderCard(card);
            this.pop(card);
        }
        if (outcome === "flipped") {
            this.pendingIndex = index;
            return;
        }
        const first = this.pendingIndex;
        this.pendingIndex = null;
        if (outcome === "matched") {
            this.matched.add(index);
            if (first !== null) this.matched.add(first);
            if (first !== null) {
                const firstCard = this.cards[first];
                if (firstCard !== undefined) this.renderCard(firstCard);
            }
            if (card !== undefined) this.renderCard(card);
            const matched = this.game.getMatchedPairCount();
            const total = this.game.getPairCount();
            this.callbacks.onStatus(`配对成功，已配对 ${matched}/${total}`);
            if (this.game.isSolved()) this.callbacks.onSolved();
            return;
        }
        this.callbacks.onStatus("再试一次");
        if (first !== null) this.shake(first);
        this.shake(index);
        this.concealTimer = setTimeout(() => {
            this.concealTimer = null;
            if (this.disposed) return;
            this.game.conceal();
            if (card !== undefined) this.renderCard(card);
            if (first !== null) {
                const firstCard = this.cards[first];
                if (firstCard !== undefined) this.renderCard(firstCard);
            }
            this.callbacks.onStatus("翻牌配对，找到相同的动物头像");
        }, FLIP_BACK_DELAY_MS);
    }

    private renderCard(card: CardRef): void {
        const faceUp = this.game.isFaceUp(card.index);
        const isMatched = this.matched.has(card.index);
        const side = card.size;
        card.graphics.clear();
        card.graphics.fillColor = WHITE;
        card.graphics.strokeColor = isMatched ? GREEN : BAR_BORDER;
        card.graphics.lineWidth = isMatched ? 4 : 3;
        card.graphics.roundRect(-side / 2, -side / 2, side, side, 20);
        card.graphics.fill();
        card.graphics.stroke();
        card.icon.active = faceUp;
        card.backLabel.node.active = !faceUp;
        card.backLabel.fontSize = side * 0.38;
        card.check.active = isMatched;
    }

    private pop(card: CardRef): void {
        card.node.setScale(1.06, 1.06, 1);
        tween(card.node).to(0.12, { scale: new Vec3(1, 1, 1) }).start();
    }

    private shake(index: number): void {
        const card = this.cards[index];
        if (card === undefined) return;
        tween(card.node)
            .to(0.06, { position: new Vec3(card.baseX + 8, card.baseY, 0) })
            .to(0.06, { position: new Vec3(card.baseX - 8, card.baseY, 0) })
            .to(0.06, { position: new Vec3(card.baseX, card.baseY, 0) })
            .start();
    }
}
