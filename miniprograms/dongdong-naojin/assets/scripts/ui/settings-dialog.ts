import { Color, Node, UITransform, view } from "cc";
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

import {
    createFeedbackButton,
    getWindowMetrics,
    openContact,
    openFeedback,
} from "./wx-actions.ts";
import type { FeedbackButtonHandle } from "./wx-actions.ts";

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
    private feedbackSlot: Node | null = null;
    private nativeFeedback: FeedbackButtonHandle | null = null;
    private feedbackTimer: ReturnType<typeof setTimeout> | null = null;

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
        // 等面板动画结束再按最终位置创建原生反馈按钮。
        this.feedbackTimer = setTimeout(() => this.attachNativeFeedback(), 220);
    }

    protected onClose(): void {
        if (this.feedbackTimer !== null) {
            clearTimeout(this.feedbackTimer);
            this.feedbackTimer = null;
        }
        this.disposeNativeFeedback();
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
                this.refreshNativeFeedback();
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
        this.feedbackSlot = feedback;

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

    private attachNativeFeedback(): void {
        this.feedbackTimer = null;
        const node = this.feedbackSlot;
        if (node === null || !node.isValid || this.nativeFeedback !== null)
            return;
        const metrics = getWindowMetrics();
        const transform = node.getComponent(UITransform);
        if (metrics === null || transform === null) return;
        const visible = view.getVisibleSize();
        if (visible.width <= 0 || visible.height <= 0) return;
        const world = node.getWorldPosition();
        const worldScale = node.getWorldScale();
        const designWidth = transform.contentSize.width * worldScale.x;
        const designHeight = transform.contentSize.height * worldScale.y;
        const left =
            ((world.x - designWidth / 2) / visible.width) * metrics.width;
        const top =
            ((visible.height - (world.y + designHeight / 2)) / visible.height) *
            metrics.height;
        const width = (designWidth / visible.width) * metrics.width;
        const height = (designHeight / visible.height) * metrics.height;
        const scale = this.store.getFontScale();
        const handle = createFeedbackButton(
            { left, top, width, height },
            Math.max(1, Math.round((height * 38 * scale) / 100)),
        );
        if (handle === null) return;
        this.nativeFeedback = handle;
        // 原生按钮覆盖在原按钮上，隐藏 Cocos 侧的视觉避免重影。
        node.active = false;
    }

    private refreshNativeFeedback(): void {
        if (this.nativeFeedback === null) return;
        this.disposeNativeFeedback();
        this.attachNativeFeedback();
    }

    private disposeNativeFeedback(): void {
        if (this.nativeFeedback !== null) {
            this.nativeFeedback.destroy();
            this.nativeFeedback = null;
        }
        const node = this.feedbackSlot;
        this.feedbackSlot = null;
        if (node !== null && node.isValid) node.active = true;
    }

    private applyVolume(kind: VolumeKind, value: number): void {
        if (!this.store.setVolume(kind, value)) return;
        this.callbacks.onVolumeChanged?.(kind, value);
    }

    private toast(message: string): void {
        if (this.container !== null) showToast(this.container, message);
    }
}
