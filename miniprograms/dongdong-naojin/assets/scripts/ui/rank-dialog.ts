import {
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    Overflow,
    SubContextView,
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
    CREAM,
    DIVIDER,
    INK,
    ORANGE,
    WHITE,
} from "./ui-builder.ts";
import { loadRankView } from "./rank-board.ts";
import type { RankBoardKind, RankRow } from "./rank-board.ts";
import { getRankSync } from "../game/rank-sync.ts";
import {
    authorizeRankPrivacy,
    hasOpenDataContext,
    inspectRankPrivacy,
    postRankMessage,
} from "../platform/wx-rank.ts";

const MUTED = new Color().fromHEX("#6B5E52");
const SELF_BG = new Color().fromHEX("#FFF1E3");
const SELF_BORDER = new Color().fromHEX("#FFD3A6");

const PANEL_WIDTH = 700;
const PANEL_HEIGHT = 1041;
const PANEL_CENTER_Y = 66;
const CONTENT_WIDTH = 636;
const HALF_CONTENT = CONTENT_WIDTH / 2;

const TAB_WIDTH = 220;
const TAB_HEIGHT = 92;
const TAB_GAP = 56;
const TAB_Y = 365;

const ROW_HEIGHT = 100;
const ROW_START_Y = 254;
const ROW_STEP = 108;
const MAX_ROWS = 5;
const SELF_ROW_HEIGHT = 112;
const SELF_ROW_Y = -316;
const LIST_AREA_HEIGHT = 680;
const LIST_AREA_Y = -32;

const DIVIDER_Y = -244;
const CLOSE_Y = -442;

// 开放数据域历史榜翻页条布局；与 open-data/index.js 的常量保持一致。
// 翻页条画在画布中（箭头与页码），主域只提供点击热区并转发 rank-page 消息。
const OPEN_DATA_SELF_ROW_HEIGHT = 112;
const OPEN_DATA_SELF_ROW_GAP = 28;
const OPEN_DATA_PAGE_STRIP_HEIGHT = 56;

// 打开历史榜前补传本地累计的最长等待时间，超时按已存 KV 读榜。
const HISTORY_SYNC_TIMEOUT_MS = 2000;

function wait(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

const AVATAR_PALETTES = [
    {
        bg: new Color().fromHEX("#E8F1F8"),
        text: new Color().fromHEX("#4A7EA8"),
    },
    {
        bg: new Color().fromHEX("#E9F5E9"),
        text: new Color().fromHEX("#2E7D32"),
    },
    {
        bg: new Color().fromHEX("#FBEFE0"),
        text: new Color().fromHEX("#B26A00"),
    },
    {
        bg: new Color().fromHEX("#F1EAF8"),
        text: new Color().fromHEX("#6A4C93"),
    },
    {
        bg: new Color().fromHEX("#FBE9E9"),
        text: new Color().fromHEX("#A64D4D"),
    },
];

const TABS: { kind: RankBoardKind; text: string; x: number }[] = [
    { kind: "week", text: "周排行", x: -(TAB_GAP / 2 + TAB_WIDTH / 2) },
    { kind: "history", text: "历史榜", x: TAB_GAP / 2 + TAB_WIDTH / 2 },
];

export interface RankDialogCallbacks {
    onClosed?: () => void;
}

export class RankDialog extends Dialog {
    private readonly host: Node;
    private readonly callbacks: RankDialogCallbacks;
    private container: Node | null = null;
    private panel: Node | null = null;
    private boardNode: Node | null = null;
    private selfRowNode: Node | null = null;
    private tabLabels: Label[] = [];
    private tabUnderlines: Graphics[] = [];
    private kind: RankBoardKind = "week";

    constructor(host: Node, callbacks: RankDialogCallbacks = {}) {
        super({ closeOnMaskTap: false });
        this.host = host;
        this.callbacks = callbacks;
    }

    protected onOpen(): void {
        const container = addNode(this.host, "rank-dialog", 0, 0, 0, 0);
        this.container = container;
        this.kind = "week";
        addDialogMask(container);
        const panel = addDialogPanel(
            container,
            "rank-panel",
            PANEL_WIDTH,
            PANEL_HEIGHT,
            PANEL_CENTER_Y,
        );
        this.panel = panel;
        playDialogIn(panel);

        addLabel(panel, "好友排行榜", 48, INK, 0, 460, { bold: true });
        this.buildTabs(panel);

        this.renderBoard();

        const close = addButton(
            panel,
            "close-button",
            CONTENT_WIDTH,
            100,
            0,
            CLOSE_Y,
            {
                radius: 24,
                fill: ORANGE,
                onPress: () => this.close(),
            },
        );
        addLabel(close, "关闭", 44, WHITE, 0, 0, { bold: true });
    }

    protected onClose(): void {
        const container = this.container;
        this.container = null;
        this.panel = null;
        this.boardNode = null;
        this.selfRowNode = null;
        this.tabLabels = [];
        this.tabUnderlines = [];
        if (container === null || !container.isValid) {
            this.callbacks.onClosed?.();
            return;
        }
        playDialogOut(container, "rank-panel", () => {
            this.callbacks.onClosed?.();
        });
    }

    private buildTabs(panel: Node): void {
        this.tabLabels = [];
        this.tabUnderlines = [];
        TABS.forEach((tab) => {
            const node = addNode(
                panel,
                `tab-${tab.kind}`,
                TAB_WIDTH,
                TAB_HEIGHT,
                tab.x,
                TAB_Y,
            );
            this.tabLabels.push(addLabel(node, tab.text, 44, MUTED, 0, 0));
            this.tabUnderlines.push(addGraphics(node, 88, 6, 0, -43));
            addPressFeedback(node, () => this.selectKind(tab.kind));
        });
        this.refreshTabs();
    }

    private selectKind(kind: RankBoardKind): void {
        if (this.kind === kind) return;
        this.kind = kind;
        this.refreshTabs();
        this.renderBoard();
    }

    private refreshTabs(): void {
        TABS.forEach((tab, index) => {
            const active = tab.kind === this.kind;
            const label = this.tabLabels[index];
            label.color = active ? ORANGE : MUTED;
            label.isBold = active;
            const underline = this.tabUnderlines[index];
            underline.clear();
            if (active) {
                underline.fillColor = ORANGE;
                underline.roundRect(-44, -3, 88, 6, 3);
                underline.fill();
            }
        });
    }

    private renderBoard(): void {
        const panel = this.panel;
        if (panel === null || !panel.isValid) return;
        this.boardNode?.destroy();
        this.selfRowNode?.destroy();
        this.selfRowNode = null;
        const board = addNode(panel, "rank-board", 0, 0, 0, 0);
        this.boardNode = board;
        // 好友数据只能由开放数据域读取，主域通过 SubContextView 显示。
        if (hasOpenDataContext()) void this.renderFriendBoard(board);
        else {
            console.warn(
                "[rank] open data context is unavailable, fallback to local board",
            );
            this.renderLocalBoard(board);
        }
    }

    private renderLocalBoard(board: Node): void {
        this.renderLocalSelfRow();
        const data = loadRankView(this.kind);
        if (!data.available) {
            this.addUnavailable(board);
            return;
        }
        data.rows.slice(0, MAX_ROWS).forEach((row, index) => {
            this.addRow(board, row, ROW_START_Y - index * ROW_STEP, index);
        });
    }

    private async renderFriendBoard(board: Node): Promise<void> {
        // 授权弹窗在这里自动唤起（调用链来自用户点击排行榜），不依赖「去授权」按钮。
        const granted = await authorizeRankPrivacy();
        if (!board.isValid) return;
        if (!granted) {
            const privacy = await inspectRankPrivacy();
            if (!board.isValid) return;
            console.warn("[rank] privacy blocked", privacy);
            this.addPrivacyPrompt(board);
            this.renderLocalSelfRow();
            return;
        }
        // 历史累计由主域上传后才写进 mgrank_total；先补传待上传队列再读榜，
        // 否则榜上自己的分数会滞后，甚至因分数为 0 整条不显示。
        if (this.kind === "history") {
            await Promise.race([
                getRankSync().flushHistory(),
                wait(HISTORY_SYNC_TIMEOUT_MS),
            ]);
            if (!board.isValid) return;
        }
        const list = addNode(
            board,
            "rank-open-data",
            CONTENT_WIDTH,
            LIST_AREA_HEIGHT,
            0,
            LIST_AREA_Y,
        );
        list.active = false;
        try {
            const subContext = list.addComponent(SubContextView);
            subContext.designResolutionSize.set(
                CONTENT_WIDTH,
                LIST_AREA_HEIGHT,
            );
            subContext.fps = 12;
            list.active = true;
        } catch (error) {
            // 构建产物缺少 openDataContext 配置时 SubContextView 初始化会抛错，降级为提示。
            console.warn("[rank] sub context init failed", error);
            list.destroy();
            this.addUnavailable(board);
            this.renderLocalSelfRow();
            return;
        }
        const posted = postRankMessage(
            this.kind === "week"
                ? { action: "show-week" }
                : { action: "show-history" },
        );
        if (!posted) {
            console.warn("[rank] open data message was not delivered");
            list.destroy();
            this.addUnavailable(board);
            this.renderLocalSelfRow();
            return;
        }
        if (this.kind === "history") this.addHistoryPageControls(list);
    }

    /** 历史榜好友超过一页时，开放数据域在列表底部绘制翻页条；主域只转发箭头点击。 */
    private addHistoryPageControls(list: Node): void {
        const stripCenterY =
            LIST_AREA_HEIGHT / 2 -
            (LIST_AREA_HEIGHT -
                OPEN_DATA_SELF_ROW_HEIGHT -
                OPEN_DATA_SELF_ROW_GAP -
                OPEN_DATA_PAGE_STRIP_HEIGHT / 2);
        const arrowX = CONTENT_WIDTH * 0.16 - HALF_CONTENT;
        const forward = (delta: 1 | -1) => () => {
            postRankMessage({ action: "rank-page", delta });
        };
        const prev = addNode(
            list,
            "rank-page-prev",
            140,
            110,
            -Math.abs(arrowX),
            stripCenterY,
        );
        addPressFeedback(prev, forward(-1));
        const next = addNode(
            list,
            "rank-page-next",
            140,
            110,
            Math.abs(arrowX),
            stripCenterY,
        );
        addPressFeedback(next, forward(1));
    }

    /** 开放数据域或授权不可用时，仅由主域绘制本地分数，名次保持「—」。 */
    private renderLocalSelfRow(): void {
        const panel = this.panel;
        if (panel === null || !panel.isValid) return;
        this.selfRowNode?.destroy();
        const container = addNode(panel, "local-self-row", 0, 0, 0, 0);
        this.selfRowNode = container;
        const divider = addGraphics(container, CONTENT_WIDTH, 1, 0, DIVIDER_Y);
        divider.fillColor = DIVIDER;
        divider.rect(-HALF_CONTENT, -0.5, CONTENT_WIDTH, 1);
        divider.fill();
        this.addSelfRow(container, loadRankView(this.kind).selfRow);
    }

    private addPrivacyPrompt(parent: Node): void {
        addLabel(
            parent,
            "好友榜需要同意隐私保护指引后才能查看",
            34,
            INK,
            0,
            60,
            { width: 620 },
        );
        const authorize = addButton(
            parent,
            "authorize-button",
            300,
            100,
            0,
            -60,
            {
                radius: 22,
                fill: ORANGE,
                onPress: () => this.renderBoard(),
            },
        );
        addLabel(authorize, "去授权", 40, WHITE, 0, 0, { bold: true });
    }

    private addUnavailable(parent: Node): void {
        addLabel(parent, "排行榜暂时无法加载，请稍后再试", 36, INK, 0, 60, {
            width: 600,
        });
        const retry = addButton(parent, "retry-button", 300, 100, 0, -60, {
            radius: 22,
            fill: WHITE,
            stroke: ORANGE,
            strokeWidth: 2,
            onPress: () => this.renderBoard(),
        });
        addLabel(retry, "重试", 40, ORANGE, 0, 0);
    }

    private addRow(parent: Node, row: RankRow, y: number, index: number): void {
        const node = addNode(
            parent,
            `rank-row-${row.rank}`,
            CONTENT_WIDTH,
            ROW_HEIGHT,
            0,
            y,
        );
        const graphics = node.addComponent(Graphics);
        graphics.fillColor = CREAM;
        graphics.roundRect(
            -HALF_CONTENT,
            -ROW_HEIGHT / 2,
            CONTENT_WIDTH,
            ROW_HEIGHT,
            16,
        );
        graphics.fill();
        this.addRowContent(node, row, index);
    }

    private addSelfRow(panel: Node, row: RankRow): Node {
        const node = addNode(
            panel,
            "self-row",
            CONTENT_WIDTH,
            SELF_ROW_HEIGHT,
            0,
            SELF_ROW_Y,
        );
        const graphics = node.addComponent(Graphics);
        graphics.fillColor = SELF_BG;
        graphics.strokeColor = ORANGE;
        graphics.lineWidth = 2;
        graphics.roundRect(
            -HALF_CONTENT,
            -SELF_ROW_HEIGHT / 2,
            CONTENT_WIDTH,
            SELF_ROW_HEIGHT,
            18,
        );
        graphics.fill();
        graphics.stroke();
        this.addRowContent(node, row, 0);
        return node;
    }

    private addRowContent(
        node: Node,
        row: RankRow,
        paletteIndex: number,
    ): void {
        const palette = AVATAR_PALETTES[paletteIndex % AVATAR_PALETTES.length];
        const rankColor = row.isSelf ? ORANGE : MUTED;
        addLabel(node, row.rankText, 32, rankColor, -276, 0, {
            width: 44,
            bold: row.isSelf,
        });

        const avatar = addNode(node, "avatar", 76, 76, -198, 0);
        const avatarGraphics = avatar.addComponent(Graphics);
        if (row.isSelf) {
            avatarGraphics.fillColor = WHITE;
            avatarGraphics.circle(0, 0, 38);
            avatarGraphics.fill();
            avatarGraphics.strokeColor = SELF_BORDER;
            avatarGraphics.lineWidth = 2;
            avatarGraphics.circle(0, 0, 37);
            avatarGraphics.stroke();
        } else {
            avatarGraphics.fillColor = palette.bg;
            avatarGraphics.circle(0, 0, 38);
            avatarGraphics.fill();
        }
        addLabel(
            avatar,
            row.avatarText,
            30,
            row.isSelf ? ORANGE : palette.text,
            0,
            0,
        );

        addLabel(node, row.name, 34, INK, -7, 0, {
            width: 270,
            align: HorizontalTextAlignment.LEFT,
            overflow: Overflow.CLAMP,
            bold: row.isSelf,
        });
        addLabel(node, row.scoreText, 34, row.isSelf ? ORANGE : INK, 218, 0, {
            width: 160,
            align: HorizontalTextAlignment.RIGHT,
            bold: true,
        });
    }
}
