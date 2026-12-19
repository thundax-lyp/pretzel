import {
    AssetManager,
    Color,
    EventTouch,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    Rect,
    Size,
    Sprite,
    SpriteFrame,
    Texture2D,
    UITransform,
    Vec3,
    assetManager,
    tween,
} from "cc";
import { addGraphics, addLabel, addNode } from "./ui-builder.ts";
import { FindDifferenceGame } from "../mini-games/find-difference/find-difference-game.ts";
import {
    FIND_DIFFERENCE_GAME_H,
    FIND_DIFFERENCE_GAME_W,
    type FindDifferenceQuestionEntry,
} from "../mini-games/find-difference/find-difference-questions.ts";

const PANEL_WIDTH = FIND_DIFFERENCE_GAME_W;
const PANEL_HEIGHT = FIND_DIFFERENCE_GAME_H;
const PANEL_A_Y = 52;
const PANEL_B_Y = -392;
const PROGRESS_Y = 300;
const DOT_START_X = 219;
const DOT_STEP = 24;
const SOLVED_DIALOG_DELAY_MS = 650;

const BORDER = new Color().fromHEX("#E0C9A8");
const RED = new Color().fromHEX("#E23A2E");
const ORANGE = new Color().fromHEX("#FF7A00");
const MUTED = new Color().fromHEX("#7A6A57");
const DOT_EMPTY_BORDER = new Color().fromHEX("#DCC9AE");
const WHITE = new Color().fromHEX("#FFFFFF");

export interface FindDifferenceFrames {
    a: SpriteFrame;
    b: SpriteFrame;
    overlays: ReadonlyMap<string, SpriteFrame>;
}

interface PanelRef {
    node: Node;
    circles: Graphics;
    overlaySprites: Sprite[];
}

export interface FindDifferenceBoardCallbacks {
    onSolved: () => void;
}

const bundleCache = new Map<string, Promise<AssetManager.Bundle>>();

// 找不同图片放在微信小游戏分包里，首次进入时按需下载并缓存 Bundle。
function loadPackBundle(name: string): Promise<AssetManager.Bundle> {
    const cached = bundleCache.get(name);
    if (cached !== undefined) return cached;
    const pending = new Promise<AssetManager.Bundle>((resolve, reject) => {
        assetManager.loadBundle(name, (error, bundle) => {
            if (error !== null) {
                bundleCache.delete(name);
                reject(error);
                return;
            }
            resolve(bundle);
        });
    });
    bundleCache.set(name, pending);
    return pending;
}

function loadTexture(
    bundle: AssetManager.Bundle,
    path: string,
): Promise<Texture2D> {
    return new Promise((resolve, reject) => {
        bundle.load(`${path}/texture`, Texture2D, (error, texture) => {
            if (error) {
                reject(error);
                return;
            }
            resolve(texture);
        });
    });
}

function frameFromTexture(name: string, texture: Texture2D): SpriteFrame {
    const frame = new SpriteFrame(name);
    frame.reset({
        texture,
        rect: new Rect(0, 0, texture.width, texture.height),
        originalSize: new Size(texture.width, texture.height),
    });
    return frame;
}

export async function loadFindDifferenceFrames(
    entry: FindDifferenceQuestionEntry,
): Promise<FindDifferenceFrames> {
    const bundle = await loadPackBundle(entry.bundle);
    const textures = await Promise.all([
        loadTexture(bundle, entry.imageA),
        loadTexture(bundle, entry.imageB),
        ...entry.diffs.map((diff) => loadTexture(bundle, diff.overlay)),
    ]);
    const texA = textures[0];
    const texB = textures[1];
    if (texA === undefined || texB === undefined) {
        throw new Error("find-difference panel textures failed to load");
    }
    const overlays = new Map<string, SpriteFrame>();
    entry.diffs.forEach((diff, index) => {
        const texture = textures[index + 2];
        if (texture === undefined) return;
        overlays.set(
            diff.id,
            frameFromTexture(`fd-${entry.id}-${diff.id}`, texture),
        );
    });
    return {
        a: frameFromTexture(`fd-${entry.id}-a`, texA),
        b: frameFromTexture(`fd-${entry.id}-b`, texB),
        overlays,
    };
}

export class FindDifferenceBoard {
    private readonly game: FindDifferenceGame;
    private readonly entry: FindDifferenceQuestionEntry;
    private readonly overlays: ReadonlyMap<string, SpriteFrame>;
    private readonly callbacks: FindDifferenceBoardCallbacks;
    private readonly panels: PanelRef[] = [];
    private readonly dots: Graphics[] = [];
    private foundLabel: Label | null = null;
    private disposed = false;
    private solvedTimer: ReturnType<typeof setTimeout> | null = null;

    constructor(
        parent: Node,
        game: FindDifferenceGame,
        entry: FindDifferenceQuestionEntry,
        swap: boolean,
        frames: FindDifferenceFrames,
        callbacks: FindDifferenceBoardCallbacks,
    ) {
        this.game = game;
        this.entry = entry;
        this.overlays = frames.overlays;
        this.callbacks = callbacks;
        const aFrame = swap ? frames.b : frames.a;
        const bFrame = swap ? frames.a : frames.b;
        this.buildProgress(parent);
        this.buildPanel(parent, aFrame, PANEL_A_Y);
        this.buildPanel(parent, bFrame, PANEL_B_Y);
        this.refresh();
    }

    dispose(): void {
        this.disposed = true;
        if (this.solvedTimer !== null) {
            clearTimeout(this.solvedTimer);
            this.solvedTimer = null;
        }
    }

    private buildProgress(parent: Node): void {
        addLabel(parent, "已找到", 30, MUTED, -271, PROGRESS_Y, {
            width: 120,
            align: HorizontalTextAlignment.LEFT,
        });
        this.foundLabel = addLabel(
            parent,
            "0",
            34,
            ORANGE,
            -196,
            PROGRESS_Y - 2,
            {
                width: 40,
                bold: true,
            },
        );
        const total = this.game.getDiffCount();
        addLabel(parent, `/ ${total} 处`, 30, MUTED, -128, PROGRESS_Y, {
            width: 120,
            align: HorizontalTextAlignment.LEFT,
        });
        for (let index = 0; index < total; index += 1) {
            const x = DOT_START_X + index * DOT_STEP;
            const dot = addNode(
                parent,
                `diff-dot-${index}`,
                18,
                18,
                x,
                PROGRESS_Y,
            );
            this.dots.push(dot.addComponent(Graphics));
        }
    }

    private buildPanel(parent: Node, frame: SpriteFrame, y: number): void {
        const node = addNode(
            parent,
            "diff-panel",
            PANEL_WIDTH,
            PANEL_HEIGHT,
            0,
            y,
        );

        const image = addNode(
            node,
            "panel-image",
            PANEL_WIDTH,
            PANEL_HEIGHT,
            0,
            0,
        );
        const sprite = image.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;

        const border = addGraphics(node, PANEL_WIDTH, PANEL_HEIGHT, 0, 0);
        border.strokeColor = BORDER;
        border.lineWidth = 3;
        border.roundRect(
            -PANEL_WIDTH / 2,
            -PANEL_HEIGHT / 2,
            PANEL_WIDTH,
            PANEL_HEIGHT,
            20,
        );
        border.stroke();

        const overlaySprites: Sprite[] = this.entry.diffs.map((diff) => {
            const overlayNode = addNode(
                node,
                `diff-overlay-${diff.id}`,
                PANEL_WIDTH,
                PANEL_HEIGHT,
                0,
                0,
            );
            const overlaySprite = overlayNode.addComponent(Sprite);
            overlaySprite.sizeMode = Sprite.SizeMode.CUSTOM;
            overlaySprite.spriteFrame = this.overlays.get(diff.id) ?? null;
            overlayNode.active = false;
            return overlaySprite;
        });

        const circles = addGraphics(node, PANEL_WIDTH, PANEL_HEIGHT, 0, 0);
        this.panels.push({ node, circles, overlaySprites });
        node.on(Node.EventType.TOUCH_END, (event: EventTouch) =>
            this.handleTap(node, event),
        );
    }

    private handleTap(node: Node, event: EventTouch): void {
        if (this.disposed || this.game.isSolved()) return;
        const transform = node.getComponent(UITransform);
        if (transform === null) return;
        const location = event.getUILocation();
        const local = transform.convertToNodeSpaceAR(
            new Vec3(location.x, location.y, 0),
        );
        const hit = this.game.tap(local.x, local.y);
        if (hit) {
            this.refresh();
            if (this.game.isSolved()) {
                // 先让最后一处红圈完成渲染，再暂停计时并延迟弹出胜利对话框。
                this.game.pause();
                this.solvedTimer = setTimeout(() => {
                    this.solvedTimer = null;
                    if (!this.disposed) this.callbacks.onSolved();
                }, SOLVED_DIALOG_DELAY_MS);
            }
            return;
        }
        const baseX = node.position.x;
        const baseY = node.position.y;
        tween(node)
            .to(0.05, { position: new Vec3(baseX + 6, baseY, 0) })
            .to(0.05, { position: new Vec3(baseX - 6, baseY, 0) })
            .to(0.05, { position: new Vec3(baseX, baseY, 0) })
            .start();
    }

    private refresh(): void {
        const found = this.game.getFoundIds();
        this.panels.forEach((panel) => {
            panel.circles.clear();
            panel.circles.strokeColor = RED;
            panel.circles.lineWidth = 5;
            this.game.getDiffs().forEach((diff) => {
                if (!found.has(diff.id)) return;
                panel.circles.circle(diff.center.x, diff.center.y, 32);
                panel.circles.stroke();
            });
            this.entry.diffs.forEach((diff, index) => {
                const overlaySprite = panel.overlaySprites[index];
                if (overlaySprite === undefined) return;
                overlaySprite.node.active = found.has(diff.id);
            });
        });
        if (this.foundLabel !== null) {
            this.foundLabel.string = `${found.size}`;
        }
        this.dots.forEach((dot, index) => {
            dot.clear();
            if (index < found.size) {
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
    }
}
