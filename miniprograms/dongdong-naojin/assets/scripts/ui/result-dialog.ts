import {
    Color,
    Graphics,
    HorizontalTextAlignment,
    Node,
    SubContextView,
    Vec3,
    tween,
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
    INK,
    ORANGE,
    WHITE,
} from "./ui-builder.ts";
import { drawSprout, drawTrophy } from "./icons.ts";
import { loadRankView } from "./rank-board.ts";
import type { RankRow } from "./rank-board.ts";
import {
    authorizeRankPrivacy,
    hasOpenDataContext,
    postRankMessage,
} from "../platform/wx-rank.ts";
import type { GameResult } from "../data/game-config.ts";

const MUTED = new Color().fromHEX("#8A7560");
const GREEN_TEXT = new Color().fromHEX("#3E7A55");
const SELF_BG = new Color().fromHEX("#FFF1E3");
const SELF_ACCENT = new Color().fromHEX("#C97A00");
const ROW_DIVIDER = new Color().fromHEX("#F0E6D8");
const PANEL_BORDER = new Color().fromHEX("#E8DAC8");
const SURFACE = new Color().fromHEX("#FAF7F2");
const SURFACE_BORDER = new Color().fromHEX("#EFE3D2");

const PANEL_WIDTH = 700;
const PANEL_HEIGHT = 1068;
const PANEL_CENTER_Y = 77;
const CONTENT_HALF = 294;
const TOP3_START_Y = -28;
const TOP3_STEP = -76;
const SELF_ROW_Y = -280;
const BUTTON_Y = -442;

const AVATAR_PALETTES = [
    {
        bg: new Color().fromHEX("#FFE8D6"),
        text: new Color().fromHEX("#C97A00"),
    },
    {
        bg: new Color().fromHEX("#E3F0E8"),
        text: new Color().fromHEX("#3E7A55"),
    },
    {
        bg: new Color().fromHEX("#E8E9F5"),
        text: new Color().fromHEX("#4B5A8A"),
    },
];

export interface ResultDialogOptions {
    success: boolean;
    result?: GameResult;
    totalScore: number;
    errorMessage?: string;
    nextGameName?: string;
    onHome: () => void;
    onRestart: () => void;
    onShare: () => void;
    onOpenRanking: () => void;
}

export class ResultDialog extends Dialog {
    private readonly host: Node;
    private readonly config: ResultDialogOptions;
    private container: Node | null = null;
    private panel: Node | null = null;
    private previewNode: Node | null = null;
    private previewReleased = false;

    constructor(host: Node, options: ResultDialogOptions) {
        super({ closeOnMaskTap: false });
        this.host = host;
        this.config = options;
    }

    protected onOpen(): void {
        const container = addNode(this.host, "result-dialog", 0, 0, 0, 0);
        this.container = container;
        addDialogMask(container);
        const panel = addDialogPanel(
            container,
            "result-panel",
            PANEL_WIDTH,
            PANEL_HEIGHT,
            PANEL_CENTER_Y,
            32,
            PANEL_BORDER,
        );
        playDialogIn(panel);
        this.panel = panel;
        if (this.config.errorMessage !== undefined) {
            this.paintError(panel, this.config.errorMessage);
            return;
        }
        this.paintResult(panel);
    }

    protected onClose(): void {
        const container = this.container;
        this.container = null;
        this.panel = null;
        this.previewNode = null;
        this.previewReleased = false;
        if (!container) return;
        playDialogOut(container, "result-panel", () => undefined);
    }

    private paintError(panel: Node, message: string): void {
        addLabel(panel, "提示", 56, INK, 0, 458, { bold: true });
        addLabel(panel, message, 32, MUTED, 0, 120, { width: 560 });

        const retry = addButton(panel, "retry-button", 440, 112, 0, -40, {
            radius: 24,
            fill: ORANGE,
            onPress: () => this.config.onRestart(),
        });
        addLabel(retry, "重试", 40, WHITE, 0, 0, { bold: true });

        const home = addButton(panel, "home-button", 440, 112, 0, -180, {
            radius: 24,
            fill: SURFACE,
            stroke: SURFACE_BORDER,
            strokeWidth: 2,
            onPress: () => this.config.onHome(),
        });
        addLabel(home, "返回首页", 38, INK, 0, 0);
    }

    private paintResult(panel: Node): void {
        const success = this.config.success;
        addLabel(
            panel,
            success ? "你真棒" : "还得多练",
            56,
            success ? ORANGE : INK,
            0,
            success ? 458 : 460,
            {
                bold: true,
            },
        );

        const illustration = addGraphics(
            panel,
            success ? 224 : 208,
            success ? 224 : 208,
            0,
            success ? 290 : 302,
        );
        if (success) drawTrophy(illustration, 112);
        else drawSprout(illustration, 104);
        illustration.node.setScale(0.85, 0.85, 1);
        tweenTo(illustration.node);

        if (success) {
            addLabel(
                panel,
                `+${this.config.result?.score ?? 0} 分`,
                62,
                ORANGE,
                0,
                146,
                {
                    bold: true,
                },
            );
            addLabel(
                panel,
                `本轮累计 ${this.config.totalScore} 分 · 已计入本周排行`,
                30,
                MUTED,
                0,
                94,
                {
                    width: 560,
                },
            );
        } else {
            addLabel(panel, "本局未完成，得 0 分", 40, INK, 0, 164, {
                bold: true,
            });
            addLabel(
                panel,
                `累计总分不变 · 本轮 ${this.config.totalScore} 分`,
                30,
                MUTED,
                0,
                124,
                {
                    width: 560,
                },
            );
            addLabel(
                panel,
                "没关系，每一次练习都是进步！",
                32,
                GREEN_TEXT,
                0,
                82,
                {
                    width: 560,
                },
            );
        }

        this.paintLeaderboard(panel);
        this.paintActionButtons(panel);
    }

    private paintPreviewHeader(panel: Node): void {
        const bar = addGraphics(panel, 6, 28, -CONTENT_HALF, 42);
        bar.fillColor = ORANGE;
        bar.roundRect(-3, -14, 6, 28, 3);
        bar.fill();
        addLabel(panel, "好友本周榜", 30, INK, -CONTENT_HALF + 120, 44, {
            width: 220,
        });
    }

    private paintLeaderboard(panel: Node): void {
        void this.paintRankList(panel);
    }

    private async paintRankList(panel: Node): Promise<void> {
        const view = loadRankView("week");
        // 好友关系数据需要用户同意隐私保护指引后才能读取。
        if (hasOpenDataContext() && (await authorizeRankPrivacy())) {
            if (!panel.isValid) return;
            this.paintPreviewHeader(panel);
            if (this.createRankPreview(panel)) {
                this.paintSelfRow(panel, view.selfRow);
                this.paintRankLink(panel);
                return;
            }
        }
        if (!panel.isValid) return;
        if (!view.available) {
            addLabel(panel, "好友排行暂不可用", 30, MUTED, 0, -90, {
                width: 480,
            });
            addLabel(
                panel,
                `本地累计 ${this.config.totalScore} 分`,
                40,
                INK,
                0,
                -150,
                {
                    bold: true,
                    width: 480,
                },
            );
            return;
        }

        this.paintPreviewHeader(panel);

        view.rows.slice(0, 3).forEach((row, index) => {
            this.paintTopRow(panel, row, index);
            if (index < 2) {
                const divider = addGraphics(
                    panel,
                    CONTENT_HALF * 2,
                    1.5,
                    0,
                    TOP3_START_Y + TOP3_STEP * index - 38,
                );
                divider.fillColor = ROW_DIVIDER;
                divider.rect(-CONTENT_HALF, -0.75, CONTENT_HALF * 2, 1.5);
                divider.fill();
            }
        });

        this.paintSelfRow(panel, view.selfRow);
        this.paintRankLink(panel);
    }

    /** 创建好友榜预览视图；失败时返回 false，由调用方降级为本地数据。 */
    private createRankPreview(panel: Node): boolean {
        const list = addNode(panel, "rank-preview", 588, 228, 0, -104);
        list.active = false;
        try {
            const subContext = list.addComponent(SubContextView);
            subContext.designResolutionSize.set(588, 228);
            subContext.fps = 12;
            list.active = true;
        } catch {
            list.destroy();
            return false;
        }
        this.previewNode = list;
        postRankMessage({ action: "show-preview" });
        return true;
    }

    /** 微信只有一张共享画布，打开好友排行榜前必须先释放预览视图。 */
    suspendRankPreview(): void {
        if (this.previewNode === null) return;
        this.previewNode.destroy();
        this.previewNode = null;
        this.previewReleased = true;
    }

    /** 排行榜关闭后重建预览并重新请求，避免结算页停在排行模式或被压扁。 */
    resumeRankPreview(): void {
        const panel = this.panel;
        if (!this.previewReleased || panel === null || !panel.isValid) return;
        this.previewReleased = false;
        if (!hasOpenDataContext()) return;
        this.createRankPreview(panel);
    }

    private paintTopRow(panel: Node, row: RankRow, index: number): void {
        const y = TOP3_START_Y + TOP3_STEP * index;
        const palette = AVATAR_PALETTES[index % AVATAR_PALETTES.length];
        addLabel(panel, `${row.rank}`, 36, MUTED, -264, y, { width: 60 });

        const avatar = addNode(panel, "avatar", 64, 64, -189, y);
        const avatarGraphics = avatar.addComponent(Graphics);
        avatarGraphics.fillColor = palette.bg;
        avatarGraphics.circle(0, 0, 32);
        avatarGraphics.fill();
        addLabel(avatar, row.avatarText, 30, palette.text, 0, 0);

        addLabel(panel, row.name, 34, INK, -17, y, {
            width: 240,
            align: HorizontalTextAlignment.LEFT,
        });
        addLabel(panel, row.scoreText, 34, INK, 194, y, {
            width: 200,
            align: HorizontalTextAlignment.RIGHT,
        });
    }

    private paintSelfRow(panel: Node, row: RankRow): void {
        const node = addNode(panel, "self-row", 588, 96, 0, SELF_ROW_Y);
        const graphics = node.addComponent(Graphics);
        graphics.fillColor = SELF_BG;
        graphics.strokeColor = ORANGE;
        graphics.lineWidth = 2;
        graphics.roundRect(-294, -48, 588, 96, 20);
        graphics.fill();
        graphics.stroke();

        addLabel(
            node,
            row.rank > 0 ? `${row.rank}` : "—",
            36,
            SELF_ACCENT,
            -264,
            0,
            {
                width: 60,
            },
        );

        const avatar = addNode(node, "avatar", 64, 64, -189, 0);
        const avatarGraphics = avatar.addComponent(Graphics);
        avatarGraphics.fillColor = new Color().fromHEX("#FFE0C2");
        avatarGraphics.circle(0, 0, 32);
        avatarGraphics.fill();
        avatarGraphics.strokeColor = ORANGE;
        avatarGraphics.lineWidth = 2;
        avatarGraphics.circle(0, 0, 31);
        avatarGraphics.stroke();
        addLabel(avatar, "我", 30, SELF_ACCENT, 0, 0);

        addLabel(node, "我", 34, INK, -17, 0, {
            bold: true,
            width: 240,
            align: HorizontalTextAlignment.LEFT,
        });
        addLabel(node, row.scoreText, 36, SELF_ACCENT, 166, 0, {
            bold: true,
            width: 200,
            align: HorizontalTextAlignment.RIGHT,
        });
    }

    private paintRankLink(panel: Node): void {
        const link = addNode(panel, "rank-link", 400, 64, 0, -367);
        addPressFeedback(link, () => this.config.onOpenRanking());
        addLabel(link, "查看本周排行榜", 32, ORANGE, -157, 0, {
            width: 300,
            align: HorizontalTextAlignment.RIGHT,
        });
        const chevron = addGraphics(link, 20, 20, 13, 0);
        chevron.strokeColor = ORANGE;
        chevron.lineWidth = 4;
        chevron.lineCap = Graphics.LineCap.ROUND;
        chevron.moveTo(-7, 6);
        chevron.lineTo(5, 0);
        chevron.lineTo(-7, -6);
        chevron.stroke();
    }

    private paintActionButtons(panel: Node): void {
        const home = addButton(panel, "home-button", 170, 112, -221, BUTTON_Y, {
            radius: 24,
            fill: SURFACE,
            stroke: SURFACE_BORDER,
            strokeWidth: 2,
            onPress: () => this.config.onHome(),
        });
        addLabel(home, "首页", 34, INK, 0, 0);

        const restart = addButton(
            panel,
            "restart-button",
            240,
            112,
            0,
            BUTTON_Y,
            {
                radius: 24,
                fill: ORANGE,
                onPress: () => this.config.onRestart(),
            },
        );
        if (this.config.nextGameName === undefined) {
            addLabel(restart, "继续挑战", 38, WHITE, 0, 0, { bold: true });
        } else {
            addLabel(restart, "继续挑战", 30, WHITE, 0, 20, { bold: true });
            addLabel(restart, this.config.nextGameName, 22, WHITE, 0, -24);
        }

        const share = addButton(
            panel,
            "share-button",
            170,
            112,
            221,
            BUTTON_Y,
            {
                radius: 24,
                fill: SURFACE,
                stroke: SURFACE_BORDER,
                strokeWidth: 2,
                onPress: () => this.config.onShare(),
            },
        );
        addLabel(share, "分享", 34, INK, 0, 0);
    }
}

function tweenTo(node: Node): void {
    tween(node)
        .delay(0.05)
        .to(0.24, { scale: new Vec3(1, 1, 1) }, { easing: "backOut" })
        .start();
}
