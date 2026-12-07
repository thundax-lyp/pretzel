import { Color, Node } from "cc";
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
import type { VolumeKind } from "./settings-store.ts";
import {
    addButton,
    addLabel,
    addNode,
    BAR_BORDER,
    CREAM,
    INK,
    ORANGE,
    WHITE,
} from "./ui-builder.ts";

import { openContact, openFeedback } from "./wx-actions.ts";

const MUTED = new Color().fromHEX("#6B5E52");
const TRACK = new Color().fromHEX("#EDE6DC");
const SEGMENT_BG = new Color().fromHEX("#F2ECE3");

const PANEL_WIDTH = 700;
const PANEL_HEIGHT = 1044;
const PANEL_CENTER_Y = 65;
const CONTENT_WIDTH = 628;
const CONTENT_HALF = CONTENT_WIDTH / 2;

export interface SettingsDialogCallbacks {
    onFontScaleChanged?: () => void;
    onVolumeChanged?: (kind: VolumeKind, value: number) => void;
    onClosed?: () => void;
}

export class SettingsDialog extends Dialog {
    private readonly host: Node;
    private readonly store: SettingsStore;
    private readonly callbacks: SettingsDialogCallbacks;
    private container: Node | null = null;

    constructor(
        host: Node,
        store: SettingsStore,
        callbacks: SettingsDialogCallbacks = {},
    ) {
        super({ closeOnMaskTap: false });
        this.host = host;
        this.store = store;
        this.callbacks = callbacks;
    }

    protected onOpen(): void {
        const container = addNode(this.host, "settings-dialog", 0, 0, 0, 0);
        this.container = container;
        addDialogMask(container);
        const panel = addDialogPanel(
            container,
            "settings-panel",
            PANEL_WIDTH,
            PANEL_HEIGHT,
            PANEL_CENTER_Y,
        );
        playDialogIn(panel);
        this.paintContent(panel);
    }

    protected onClose(): void {
        const container = this.container;
        this.container = null;
        if (container === null || !container.isValid) {
            this.callbacks.onClosed?.();
            return;
        }
        playDialogOut(container, "settings-panel", () => {
            this.callbacks.onClosed?.();
        });
    }

    private paintContent(panel: Node): void {
        addLabel(panel, "设置", 48, INK, 0, 453, { bold: true });

        const settings = this.store.get();
        addVolumeRow(panel, {
            title: "音效",
            labelY: 370,
            sliderY: 288,
            initial: settings.soundVolume,
            contentHalf: CONTENT_HALF,
            trackWidth: 404,
            trackHeight: 12,
            trackColor: TRACK,
            knobRadius: 22,
            knobStrokeWidth: 4,
            labelFontSize: 32,
            valueFontSize: 34,
            onChange: (value) => this.applyVolume("sound", value),
        });
        addVolumeRow(panel, {
            title: "音乐",
            labelY: 198,
            sliderY: 116,
            initial: settings.musicVolume,
            contentHalf: CONTENT_HALF,
            trackWidth: 404,
            trackHeight: 12,
            trackColor: TRACK,
            knobRadius: 22,
            knobStrokeWidth: 4,
            labelFontSize: 32,
            valueFontSize: 34,
            onChange: (value) => this.applyVolume("music", value),
        });

        addLabel(panel, "字体大小", 32, INK, -CONTENT_HALF + 100, 22, {
            width: 200,
        });
        addFontSegmented(panel, {
            y: -68,
            width: CONTENT_WIDTH,
            height: 116,
            radius: 24,
            background: SEGMENT_BG,
            pillFill: WHITE,
            pillRadius: 18,
            itemInsetX: 8,
            pillInsetX: 0,
            pillInsetY: 8,
            activeTextColor: ORANGE,
            inactiveTextColor: MUTED,
            activeFontSize: 36,
            inactiveFontSize: 36,
            active: settings.fontSize,
            onChange: (level) => {
                this.store.setFontSize(level);
                this.callbacks.onFontScaleChanged?.();
            },
        });

        const feedback = addButton(
            panel,
            "feedback-button",
            CONTENT_WIDTH,
            100,
            0,
            -202,
            {
                radius: 24,
                fill: CREAM,
                stroke: BAR_BORDER,
                strokeWidth: 2,
                onPress: () => openFeedback((message) => this.toast(message)),
            },
        );
        addLabel(feedback, "问题反馈", 38, INK, 0, 0);

        const contact = addButton(
            panel,
            "contact-button",
            CONTENT_WIDTH,
            100,
            0,
            -320,
            {
                radius: 24,
                fill: CREAM,
                stroke: BAR_BORDER,
                strokeWidth: 2,
                onPress: () => openContact((message) => this.toast(message)),
            },
        );
        addLabel(contact, "联系客服", 38, INK, 0, 0);

        const close = addButton(
            panel,
            "close-button",
            CONTENT_WIDTH,
            104,
            0,
            -448,
            {
                radius: 24,
                fill: ORANGE,
                onPress: () => this.close(),
            },
        );
        addLabel(close, "关闭", 44, WHITE, 0, 0, { bold: true });
    }

    private applyVolume(kind: VolumeKind, value: number): void {
        if (!this.store.setVolume(kind, value)) return;
        this.callbacks.onVolumeChanged?.(kind, value);
    }

    private toast(message: string): void {
        if (this.container !== null) showToast(this.container, message);
    }
}
