import {
    Color,
    EventTouch,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    UITransform,
    Vec3,
    tween,
} from "cc";
import { addGraphics, addLabel, addNode } from "./ui-builder.ts";
import { FindDifferenceGame } from "../mini-games/find-difference/find-difference-game.ts";
import {
    type SceneState,
} from "../mini-games/find-difference/find-difference-scene.ts";

const PANEL_WIDTH = 662;
const PANEL_HEIGHT = 428;
const PANEL_A_Y = 117;
const PANEL_B_Y = -335;
const PROGRESS_Y = 351;
const DOT_START_X = 219;
const DOT_STEP = 24;

const WALL = new Color().fromHEX("#FBF1E2");
const FLOOR = new Color().fromHEX("#E8D3B6");
const RUG = new Color().fromHEX("#EFD9B8");
const SKY = new Color().fromHEX("#CFE6F5");
const FRAME = new Color().fromHEX("#D3B183");
const CREAM = new Color().fromHEX("#FFF9F0");
const MOUNTAIN = new Color().fromHEX("#A8C4A0");
const SUN = new Color().fromHEX("#F2B33D");
const TABLE = new Color().fromHEX("#D9A76B");
const LEG = new Color().fromHEX("#C08E55");
const SAUCER = new Color().fromHEX("#D8C6AC");
const RIM = new Color().fromHEX("#B87A4A");
const LEAF = new Color().fromHEX("#6B9B58");
const BOOK_GREEN = new Color().fromHEX("#7C9B6B");
const BOOK_GOLD = new Color().fromHEX("#D8A95F");
const BOOK_BROWN = new Color().fromHEX("#C98A5A");
const BORDER = new Color().fromHEX("#E0C9A8");
const RED = new Color().fromHEX("#E23A2E");
const ORANGE = new Color().fromHEX("#FF7A00");
const MUTED = new Color().fromHEX("#7A6A57");
const DOT_EMPTY_BORDER = new Color().fromHEX("#DCC9AE");
const WHITE = new Color().fromHEX("#FFFFFF");

interface PanelRef {
    node: Node;
    overlay: Graphics;
}

export interface FindDifferenceBoardCallbacks {
    onSolved: () => void;
}

export class FindDifferenceBoard {
    private readonly game: FindDifferenceGame;
    private readonly callbacks: FindDifferenceBoardCallbacks;
    private readonly panels: PanelRef[] = [];
    private readonly dots: Graphics[] = [];
    private foundLabel: Label | null = null;
    private disposed = false;

    constructor(
        parent: Node,
        game: FindDifferenceGame,
        base: SceneState,
        variant: SceneState,
        callbacks: FindDifferenceBoardCallbacks,
    ) {
        this.game = game;
        this.callbacks = callbacks;
        this.buildProgress(parent);
        this.buildPanel(parent, base, PANEL_A_Y);
        this.buildPanel(parent, variant, PANEL_B_Y);
        this.refresh();
    }

    dispose(): void {
        this.disposed = true;
    }

    private buildProgress(parent: Node): void {
        addLabel(parent, "已找到", 30, MUTED, -271, PROGRESS_Y, {
            width: 120,
            align: HorizontalTextAlignment.LEFT,
        });
        this.foundLabel = addLabel(parent, "0", 34, ORANGE, -196, PROGRESS_Y - 2, {
            width: 40,
            bold: true,
        });
        const total = this.game.getDiffCount();
        addLabel(parent, `/ ${total} 处`, 30, MUTED, -128, PROGRESS_Y, {
            width: 120,
            align: HorizontalTextAlignment.LEFT,
        });
        for (let index = 0; index < total; index += 1) {
            const x = DOT_START_X + index * DOT_STEP;
            const dot = addNode(parent, `diff-dot-${index}`, 18, 18, x, PROGRESS_Y);
            this.dots.push(dot.addComponent(Graphics));
        }
    }

    private buildPanel(parent: Node, state: SceneState, y: number): void {
        const node = addNode(parent, "diff-panel", PANEL_WIDTH, PANEL_HEIGHT, 0, y);
        const scene = node.addComponent(Graphics);
        drawScene(scene, state);
        scene.strokeColor = BORDER;
        scene.lineWidth = 3;
        scene.roundRect(-PANEL_WIDTH / 2, -PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT, 20);
        scene.stroke();
        const overlay = addGraphics(node, 0, 0, 0, 0);
        this.panels.push({ node, overlay });
        node.on(Node.EventType.TOUCH_END, (event: EventTouch) => this.handleTap(node, event));
    }

    private handleTap(node: Node, event: EventTouch): void {
        if (this.disposed || this.game.isSolved()) return;
        const transform = node.getComponent(UITransform);
        if (transform === null) return;
        const location = event.getUILocation();
        const local = transform.convertToNodeSpaceAR(new Vec3(location.x, location.y, 0));
        const hit = this.game.tap(local.x, local.y);
        if (hit) {
            this.refresh();
            if (this.game.isSolved()) this.callbacks.onSolved();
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
            panel.overlay.clear();
            panel.overlay.strokeColor = RED;
            panel.overlay.lineWidth = 5;
            this.game.getDiffs().forEach((diff) => {
                if (!found.has(diff.id)) return;
                panel.overlay.circle(diff.center.x, diff.center.y, 32);
                panel.overlay.stroke();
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

function drawScene(graphics: Graphics, state: SceneState): void {
    graphics.fillColor = WALL;
    graphics.rect(-331, -86, 662, 300);
    graphics.fill();
    graphics.fillColor = FLOOR;
    graphics.rect(-331, -214, 662, 128);
    graphics.fill();
    graphics.fillColor = RUG;
    graphics.ellipse(-1, -172, 252, 34);
    graphics.fill();

    graphics.fillColor = WHITE;
    graphics.rect(-269, -2, 184, 164);
    graphics.fill();
    graphics.fillColor = SKY;
    graphics.rect(-261, 6, 168, 148);
    graphics.fill();
    graphics.strokeColor = FRAME;
    graphics.lineWidth = 8;
    graphics.rect(-269, -2, 184, 164);
    graphics.stroke();
    graphics.moveTo(-181, 162);
    graphics.lineTo(-181, -2);
    graphics.moveTo(-269, 84);
    graphics.lineTo(-85, 84);
    graphics.stroke();

    graphics.fillColor = new Color().fromHEX(state.curtain);
    graphics.roundRect(-299, -20, 30, 190, 8);
    graphics.fill();
    graphics.roundRect(-87, -20, 30, 190, 8);
    graphics.fill();

    graphics.fillColor = CREAM;
    graphics.rect(117, 54, 138, 108);
    graphics.fill();
    graphics.strokeColor = FRAME;
    graphics.lineWidth = 6;
    graphics.rect(117, 54, 138, 108);
    graphics.stroke();
    graphics.fillColor = MOUNTAIN;
    graphics.moveTo(125, 62);
    graphics.lineTo(159, 106);
    graphics.lineTo(185, 78);
    graphics.lineTo(201, 98);
    graphics.lineTo(247, 62);
    graphics.close();
    graphics.fill();
    if (state.sun) {
        graphics.fillColor = SUN;
        graphics.circle(229, 124, 15);
        graphics.fill();
    }

    graphics.fillColor = TABLE;
    graphics.roundRect(-223, -100, 352, 22, 6);
    graphics.fill();
    graphics.fillColor = LEG;
    graphics.rect(-205, -174, 18, 74);
    graphics.fill();
    graphics.rect(93, -174, 18, 74);
    graphics.fill();

    graphics.fillColor = SAUCER;
    graphics.ellipse(-129, -78, 32, 6);
    graphics.fill();
    graphics.fillColor = new Color().fromHEX(state.cup);
    graphics.roundRect(-151, -76, 44, 44, 8);
    graphics.fill();
    graphics.strokeColor = new Color().fromHEX(state.cup);
    graphics.lineWidth = 7;
    graphics.arc(-107, -54, 14, -Math.PI / 2, Math.PI / 2, false);
    graphics.stroke();

    graphics.fillColor = BOOK_GREEN;
    graphics.rect(9, -80, 74, 26);
    graphics.fill();
    if (state.books >= 2) {
        graphics.fillColor = BOOK_GOLD;
        graphics.rect(15, -54, 62, 26);
        graphics.fill();
    }
    if (state.books >= 3) {
        graphics.fillColor = BOOK_BROWN;
        graphics.rect(13, -28, 54, 26);
        graphics.fill();
    }

    graphics.fillColor = RIM;
    graphics.roundRect(261, -6, 66, 14, 4);
    graphics.fill();
    graphics.fillColor = new Color().fromHEX(state.pot);
    graphics.moveTo(265, -6);
    graphics.lineTo(327, -6);
    graphics.lineTo(319, -60);
    graphics.lineTo(273, -60);
    graphics.close();
    graphics.fill();
    graphics.fillColor = LEAF;
    graphics.circle(281, 24, 13);
    graphics.circle(303, 42, 13);
    graphics.circle(325, 22, 13);
    graphics.fill();
    graphics.strokeColor = LEAF;
    graphics.lineWidth = 4;
    graphics.moveTo(281, 24);
    graphics.lineTo(292, 0);
    graphics.moveTo(303, 42);
    graphics.lineTo(298, 0);
    graphics.moveTo(325, 22);
    graphics.lineTo(305, 0);
    graphics.stroke();
}
