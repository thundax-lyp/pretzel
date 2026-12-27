import {
    Color,
    EventTouch,
    Graphics,
    Label,
    Node,
    UITransform,
    Vec3,
} from "cc";
import { Dialog } from "./dialog.ts";
import {
    addDialogMask,
    addDialogPanel,
    playDialogIn,
    playDialogOut,
} from "./dialog-frame.ts";
import {
    addButton,
    addGraphics,
    addLabel,
    addNode,
    addPressFeedback,
    BAR_BORDER,
    CREAM,
    INK,
    ORANGE,
    WHITE,
} from "./ui-builder.ts";
import {
    freeChallengeGridRowY,
    FREE_CHALLENGE_CANCEL_H,
    FREE_CHALLENGE_CANCEL_Y,
    FREE_CHALLENGE_GRID_BTN_H,
    FREE_CHALLENGE_PANEL_CENTER_Y,
    FREE_CHALLENGE_PANEL_HEIGHT,
} from "./dialog-fit.ts";
import { GAME_IDS, GAME_NAMES } from "../data/game-config.ts";
import type { DifficultyLevel, GameId } from "../data/game-config.ts";

const MUTED = new Color().fromHEX("#8A7560");
const SEGMENT_BG = new Color().fromHEX("#F2ECE3");

const PANEL_WIDTH = 640;
const PANEL_HEIGHT = FREE_CHALLENGE_PANEL_HEIGHT;
const PANEL_CENTER_Y = FREE_CHALLENGE_PANEL_CENTER_Y;
const CONTENT_HALF = 300;

const TITLE_Y = 540;
const HINT_Y = 490;
const DIFF_LABEL_Y = 440;
const DIFF_Y = 392;

const GRID_BTN_W = 280;
const GRID_BTN_H = FREE_CHALLENGE_GRID_BTN_H;
const GRID_COL_X = [-150, 150];

const DIFF_BG_W = 528;
const DIFF_BG_H = 68;
const DIFF_ITEM_W = 96;
const DIFF_ITEM_H = 56;
const DIFF_GAP = 12;

const CANCEL_Y = FREE_CHALLENGE_CANCEL_Y;
const CANCEL_H = FREE_CHALLENGE_CANCEL_H;

const DIFFICULTIES: DifficultyLevel[] = [1, 2, 3, 4, 5];


export interface DebugGameSelection {
    gameId: GameId;
    difficulty: DifficultyLevel;
}

export interface DebugGameDialogCallbacks {
    onSelect: (selection: DebugGameSelection) => void;
    onClosed?: () => void;
}

export class DebugGameDialog extends Dialog {
    private readonly host: Node;
    private readonly callbacks: DebugGameDialogCallbacks;
    private container: Node | null = null;
    private panel: Node | null = null;
    private difficulty: DifficultyLevel = 1;
    private readonly diffLabels: Label[] = [];
    private readonly diffPills: Graphics[] = [];

    constructor(host: Node, callbacks: DebugGameDialogCallbacks) {
        super({ closeOnMaskTap: true });
        this.host = host;
        this.callbacks = callbacks;
    }

    protected onOpen(): void {
        this.difficulty = 1;
        this.diffLabels.length = 0;
        this.diffPills.length = 0;
        const container = addNode(this.host, "debug-game-dialog", 0, 0, 0, 0);
        this.container = container;
        const mask = addDialogMask(container);
        mask.on(Node.EventType.TOUCH_END, this.onMaskTouchEnd, this);
        const panel = addDialogPanel(
            container,
            "debug-game-panel",
            PANEL_WIDTH,
            PANEL_HEIGHT,
            PANEL_CENTER_Y,
        );
        this.panel = panel;
        playDialogIn(panel);
        this.paintContent(panel);
    }

    protected onClose(): void {
        const container = this.container;
        this.container = null;
        this.panel = null;
        this.diffLabels.length = 0;
        this.diffPills.length = 0;
        if (container === null || !container.isValid) {
            this.callbacks.onClosed?.();
            return;
        }
        playDialogOut(container, "debug-game-panel", () => {
            this.callbacks.onClosed?.();
        });
    }

    private onMaskTouchEnd(event: EventTouch): void {
        const panel = this.panel;
        const ui = panel?.getComponent(UITransform) ?? null;
        if (panel === null || ui === null) return;
        const location = event.getUILocation();
        const local = ui.convertToNodeSpaceAR(
            new Vec3(location.x, location.y, 0),
        );
        const insidePanel =
            Math.abs(local.x) <= PANEL_WIDTH / 2 &&
            Math.abs(local.y) <= PANEL_HEIGHT / 2;
        if (insidePanel) return;
        this.close();
    }

    private paintContent(panel: Node): void {
        addLabel(panel, "自由挑战", 46, INK, 0, TITLE_Y, { bold: true });
        addLabel(
            panel,
            "选择游戏类型与难度，直接进入对应玩法",
            20,
            MUTED,
            0,
            HINT_Y,
            {
                width: 560,
            },
        );
        this.paintDifficultyPicker(panel);
        this.paintGameGrid(panel);
        const cancel = addButton(
            panel,
            "cancel-button",
            CONTENT_HALF * 2,
            CANCEL_H,
            0,
            CANCEL_Y,
            {
                radius: 24,
                fill: ORANGE,
                onPress: () => this.close(),
            },
        );
        addLabel(cancel, "取消", 40, WHITE, 0, 0, { bold: true });
    }

    private paintDifficultyPicker(panel: Node): void {
        addLabel(panel, "难度", 28, MUTED, 0, DIFF_LABEL_Y);
        const bg = addGraphics(panel, DIFF_BG_W, DIFF_BG_H, 0, DIFF_Y);
        bg.fillColor = SEGMENT_BG;
        bg.roundRect(-DIFF_BG_W / 2, -DIFF_BG_H / 2, DIFF_BG_W, DIFF_BG_H, 16);
        bg.fill();
        const total = (DIFFICULTIES.length - 1) * (DIFF_ITEM_W + DIFF_GAP);
        DIFFICULTIES.forEach((level, index) => {
            const x = -total / 2 + index * (DIFF_ITEM_W + DIFF_GAP);
            const item = addNode(
                panel,
                `diff-${level}`,
                DIFF_ITEM_W,
                DIFF_ITEM_H,
                x,
                DIFF_Y,
            );
            const pill = item.addComponent(Graphics);
            addPressFeedback(item, () => this.selectDifficulty(level));
            this.diffPills.push(pill);
            this.diffLabels.push(addLabel(item, `${level}`, 32, MUTED, 0, 0));
        });
        this.refreshDifficulty();
    }

    private selectDifficulty(level: DifficultyLevel): void {
        if (this.difficulty === level) return;
        this.difficulty = level;
        this.refreshDifficulty();
    }

    private refreshDifficulty(): void {
        DIFFICULTIES.forEach((level, index) => {
            const pill = this.diffPills[index];
            const label = this.diffLabels[index];
            if (pill === undefined || label === undefined) return;
            const active = level === this.difficulty;
            pill.clear();
            if (active) {
                pill.fillColor = ORANGE;
                pill.roundRect(
                    -DIFF_ITEM_W / 2,
                    -DIFF_ITEM_H / 2,
                    DIFF_ITEM_W,
                    DIFF_ITEM_H,
                    14,
                );
                pill.fill();
            }
            label.color = active ? WHITE : MUTED;
            label.isBold = active;
        });
    }

    private paintGameGrid(panel: Node): void {
        GAME_IDS.forEach((gameId, index) => {
            const row = Math.floor(index / 2);
            const col = index % 2;
            const lastSingle =
                GAME_IDS.length % 2 === 1 && index === GAME_IDS.length - 1;
            const x = lastSingle ? 0 : GRID_COL_X[col];
            const y = freeChallengeGridRowY(row);
            const button = addButton(
                panel,
                `game-${gameId}`,
                GRID_BTN_W,
                GRID_BTN_H,
                x,
                y,
                {
                    radius: 20,
                    fill: CREAM,
                    stroke: BAR_BORDER,
                    strokeWidth: 2,
                    onPress: () => this.selectGame(gameId),
                },
            );
            addLabel(button, GAME_NAMES[gameId], 30, INK, 0, 8, {
                bold: true,
            });
            addLabel(button, gameId, 20, MUTED, 0, -18);
        });
    }

    private selectGame(gameId: GameId): void {
        const selection: DebugGameSelection = {
            gameId,
            difficulty: this.difficulty,
        };
        this.callbacks.onSelect(selection);
        this.close();
    }
}
