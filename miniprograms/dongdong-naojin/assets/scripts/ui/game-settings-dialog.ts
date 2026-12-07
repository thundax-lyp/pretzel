import { Color, Graphics, HorizontalTextAlignment, Node } from "cc";
import { Dialog } from "./dialog.ts";
import {
    addDialogMask,
    addDialogPanel,
    playDialogIn,
    playDialogOut,
    showToast,
} from "./dialog-frame.ts";
import { addFontSegmented, addVolumeRow } from "./settings-controls.ts";
import { SettingsStore } from "./settings-store.ts";
import type { FontSizeLevel, VolumeKind } from "./settings-store.ts";
import {
    addButton,
    addGraphics,
    addLabel,
    addNode,
    INK,
    ORANGE,
    WHITE,
} from "./ui-builder.ts";
import { openContact, openFeedback } from "./wx-actions.ts";

const MUTED = new Color().fromHEX("#6B5E52");
const TRACK = new Color().fromHEX("#EFE3D2");
const SURFACE = new Color().fromHEX("#FAF7F2");
const SURFACE_BORDER = new Color().fromHEX("#EFE3D2");
const PANEL_BORDER = new Color().fromHEX("#E8DAC8");
const SEGMENT_BG = new Color().fromHEX("#F5EDE2");
const PAUSE_BG = new Color().fromHEX("#FFF4E8");
const PAUSE_BORDER = new Color().fromHEX("#FFD9B0");
const PAUSE_TEXT = new Color().fromHEX("#B26B00");

const PANEL_WIDTH = 700;
const PANEL_HEIGHT = 1140;
const PANEL_CENTER_Y = -21;
const CONTENT_WIDTH = 612;
const CONTENT_HALF = CONTENT_WIDTH / 2;

const FONT_LABELS: Record<FontSizeLevel, string> = {
    small: "小",
    medium: "中",
    large: "大",
};

export interface GameSettingsDialogCallbacks {
    onFontScaleChanged?: () => void;
    onVolumeChanged?: (kind: VolumeKind, value: number) => void;
    onHome?: () => void;
    onClosed?: () => void;
}

export class GameSettingsDialog extends Dialog {
    private readonly host: Node;
    private readonly store: SettingsStore;
    private readonly callbacks: GameSettingsDialogCallbacks;
    private container: Node | null = null;

    constructor(
        host: Node,
        store: SettingsStore,
        callbacks: GameSettingsDialogCallbacks = {},
    ) {
        super({ closeOnMaskTap: false });
        this.host = host;
        this.store = store;
        this.callbacks = callbacks;
    }

    protected onOpen(): void {
        const container = addNode(
            this.host,
            "game-settings-dialog",
            0,
            0,
            0,
            0,
        );
        this.container = container;
        addDialogMask(container);
        const panel = addDialogPanel(
            container,
            "game-settings-panel",
            PANEL_WIDTH,
            PANEL_HEIGHT,
            PANEL_CENTER_Y,
            32,
            PANEL_BORDER,
        );
        playDialogIn(panel);
        this.paintPauseChip(container);
        this.paintContent(panel);
    }

    protected onClose(): void {
        const container = this.container;
        this.container = null;
        if (container === null || !container.isValid) {
            this.callbacks.onClosed?.();
            return;
        }
        playDialogOut(container, "game-settings-panel", () => {
            this.callbacks.onClosed?.();
        });
    }

    private paintPauseChip(container: Node): void {
        const chip = addGraphics(container, 220, 56, 0, 591);
        chip.fillColor = PAUSE_BG;
        chip.strokeColor = PAUSE_BORDER;
        chip.lineWidth = 2;
        chip.roundRect(-110, -28, 220, 56, 28);
        chip.fill();
        chip.stroke();

        const bars = addGraphics(container, 20, 22, -75, 591);
        bars.fillColor = PAUSE_TEXT;
        bars.roundRect(-10, -11, 7, 22, 3);
        bars.roundRect(3, -11, 7, 22, 3);
        bars.fill();

        addLabel(container, "计时已暂停", 26, PAUSE_TEXT, 27, 591, {
            width: 160,
        });
    }

    private paintContent(panel: Node): void {
        // 内容整体上移，给最下方关闭按钮留出与顶部相近的面板内边距。
        addLabel(panel, "设置", 48, INK, 0, 494, { bold: true });

        const settings = this.store.get();
        addVolumeRow(panel, {
            title: "音效",
            labelY: 436,
            sliderY: 359,
            initial: settings.soundVolume,
            contentHalf: CONTENT_HALF,
            trackWidth: 388,
            trackHeight: 16,
            trackColor: TRACK,
            knobRadius: 24,
            knobStrokeWidth: 5,
            labelFontSize: 36,
            valueFontSize: 34,
            onChange: (value) => this.applyVolume("sound", value),
        });
        addVolumeRow(panel, {
            title: "音乐",
            labelY: 278,
            sliderY: 201,
            initial: settings.musicVolume,
            contentHalf: CONTENT_HALF,
            trackWidth: 388,
            trackHeight: 16,
            trackColor: TRACK,
            knobRadius: 24,
            knobStrokeWidth: 5,
            labelFontSize: 36,
            valueFontSize: 34,
            onChange: (value) => this.applyVolume("music", value),
        });

        addLabel(panel, "字体大小", 36, INK, -CONTENT_HALF + 100, 120, {
            width: 200,
        });
        const fontValue = addLabel(
            panel,
            FONT_LABELS[settings.fontSize],
            34,
            MUTED,
            CONTENT_HALF - 50,
            120,
            {
                width: 100,
                align: HorizontalTextAlignment.RIGHT,
            },
        );

        addFontSegmented(panel, {
            y: 35,
            width: CONTENT_WIDTH,
            height: 100,
            radius: 50,
            background: SEGMENT_BG,
            pillFill: ORANGE,
            pillRadius: 42,
            itemInsetX: 0,
            pillInsetX: 4,
            pillInsetY: 8,
            activeTextColor: WHITE,
            inactiveTextColor: MUTED,
            activeFontSize: 40,
            inactiveFontSize: 38,
            active: settings.fontSize,
            onChange: (level) => {
                fontValue.string = FONT_LABELS[level];
                this.store.setFontSize(level);
                this.callbacks.onFontScaleChanged?.();
            },
        });

        this.paintRow(panel, "问题反馈", -91, () => this.toastFeedback());
        this.paintRow(panel, "联系客服", -219, () => this.toastContact());

        const home = addButton(
            panel,
            "home-button",
            CONTENT_WIDTH,
            112,
            0,
            -347,
            {
                radius: 24,
                fill: SURFACE,
                stroke: SURFACE_BORDER,
                strokeWidth: 2,
                onPress: () => this.returnHome(),
            },
        );
        addLabel(home, "返回首页", 36, INK, 0, 0);

        const close = addButton(
            panel,
            "close-button",
            CONTENT_WIDTH,
            112,
            0,
            -475,
            {
                radius: 24,
                fill: ORANGE,
                onPress: () => this.close(),
            },
        );
        addLabel(close, "关闭", 40, WHITE, 0, 0, { bold: true });
    }

    private applyVolume(kind: VolumeKind, value: number): void {
        if (!this.store.setVolume(kind, value)) return;
        this.callbacks.onVolumeChanged?.(kind, value);
    }

    private returnHome(): void {
        if (this.callbacks.onHome === undefined) {
            this.close();
            return;
        }
        this.callbacks.onHome();
    }

    private paintRow(
        panel: Node,
        text: string,
        y: number,
        onPress: () => void,
    ): void {
        const row = addButton(
            panel,
            `${text}-button`,
            CONTENT_WIDTH,
            112,
            0,
            y,
            {
                radius: 24,
                fill: SURFACE,
                stroke: SURFACE_BORDER,
                strokeWidth: 2,
                onPress,
            },
        );
        addLabel(row, text, 36, INK, 0, 0);

        const chevron = addGraphics(row, 20, 20, CONTENT_HALF - 26, 0);
        chevron.strokeColor = new Color().fromHEX("#B9A78F");
        chevron.lineWidth = 4;
        chevron.lineCap = Graphics.LineCap.ROUND;
        chevron.moveTo(-7, 6);
        chevron.lineTo(5, 0);
        chevron.lineTo(-7, -6);
        chevron.stroke();
    }

    private toastFeedback(): void {
        openFeedback((message) => this.toast(message));
    }

    private toastContact(): void {
        openContact((message) => this.toast(message));
    }

    private toast(message: string): void {
        if (this.container !== null) showToast(this.container, message);
    }
}
