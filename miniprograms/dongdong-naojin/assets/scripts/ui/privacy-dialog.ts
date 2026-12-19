import { Color, Node } from "cc";
import { Dialog } from "./dialog.ts";
import {
    addDialogMask,
    addDialogPanel,
    playDialogIn,
    playDialogOut,
} from "./dialog-frame.ts";
import {
    addButton,
    addLabel,
    addNode,
    addPressFeedback,
    INK,
    ORANGE,
    WHITE,
} from "./ui-builder.ts";
import { openPrivacyContract } from "../platform/wx-privacy.ts";
import type { PrivacyRequester } from "../platform/wx-privacy.ts";

const MUTED = new Color().fromHEX("#6B5E52");
const LINK = new Color().fromHEX("#C97A00");
const SURFACE = new Color().fromHEX("#FAF7F2");
const SURFACE_BORDER = new Color().fromHEX("#EFE3D2");

const PANEL_WIDTH = 660;
const PANEL_HEIGHT = 820;
const PANEL_CENTER_Y = 60;
const CONTENT_WIDTH = 560;

export interface PrivacyDialogCallbacks {
    onClosed?: () => void;
}

/** 自定义隐私授权弹窗：同意/拒绝都会回传 resolve，好友关系接口才能继续执行。 */
export class PrivacyDialog extends Dialog {
    private readonly host: Node;
    private readonly callbacks: PrivacyDialogCallbacks;
    private requester: PrivacyRequester;
    private container: Node | null = null;
    private decided = false;

    constructor(
        host: Node,
        requester: PrivacyRequester,
        callbacks: PrivacyDialogCallbacks = {},
    ) {
        super({ closeOnMaskTap: false });
        this.host = host;
        this.requester = requester;
        this.callbacks = callbacks;
    }

    /** 已有弹窗时切换到新的隐私请求，避免多个接口各自弹窗。 */
    attach(requester: PrivacyRequester): void {
        this.requester = requester;
        requester.expose();
    }

    protected onOpen(): void {
        const container = addNode(this.host, "privacy-dialog", 0, 0, 0, 0);
        this.container = container;
        addDialogMask(container);
        const panel = addDialogPanel(
            container,
            "privacy-panel",
            PANEL_WIDTH,
            PANEL_HEIGHT,
            PANEL_CENTER_Y,
        );
        playDialogIn(panel);

        addLabel(panel, "隐私保护提示", 46, INK, 0, 300, { bold: true });
        addLabel(
            panel,
            "为了展示好友排行榜并记录你的成绩，需要你阅读并同意《用户隐私保护指引》。",
            30,
            MUTED,
            0,
            170,
            { width: 520, height: 132 },
        );

        const link = addNode(panel, "privacy-link", CONTENT_WIDTH, 60, 0, 60);
        addLabel(link, "查看《用户隐私保护指引》", 30, LINK, 0, 0, {
            bold: true,
        });
        addPressFeedback(link, () => openPrivacyContract());

        const agree = addButton(
            panel,
            "privacy-agree",
            CONTENT_WIDTH,
            100,
            0,
            -90,
            {
                radius: 24,
                fill: ORANGE,
                onPress: () => this.decide(true),
            },
        );
        addLabel(agree, "同意并继续", 40, WHITE, 0, 0, { bold: true });

        const decline = addButton(
            panel,
            "privacy-decline",
            CONTENT_WIDTH,
            100,
            0,
            -220,
            {
                radius: 24,
                fill: SURFACE,
                stroke: SURFACE_BORDER,
                strokeWidth: 2,
                onPress: () => this.decide(false),
            },
        );
        addLabel(decline, "暂不", 38, INK, 0, 0);

        this.requester.expose();
    }

    protected onClose(): void {
        const container = this.container;
        this.container = null;
        if (!this.decided) this.requester.disagree();
        if (container === null || !container.isValid) {
            this.callbacks.onClosed?.();
            return;
        }
        playDialogOut(container, "privacy-panel", () => {
            this.callbacks.onClosed?.();
        });
    }

    private decide(agree: boolean): void {
        if (this.decided) return;
        this.decided = true;
        if (agree) this.requester.agree();
        else this.requester.disagree();
        this.close();
    }
}
