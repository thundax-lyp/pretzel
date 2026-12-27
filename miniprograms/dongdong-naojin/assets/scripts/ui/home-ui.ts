import { Component, Game, Node, Widget, _decorator, game } from "cc";
import {
    addButton,
    addGraphics,
    addLabel,
    addNode,
    addTitle,
    BAR_BORDER,
    BROWN,
    CREAM,
    FOG,
    INK,
    ORANGE,
    PEACH,
    SAND,
    WHITE,
} from "./ui-builder.ts";
import { drawGearIcon, drawRankingIcon, drawShareIcon } from "./icons.ts";
import { DebugGameDialog } from "./debug-game-dialog.ts";
import type { DifficultyLevel, GameId } from "../data/game-config.ts";
import { SettingsStore } from "./settings-store.ts";
import { SettingsDialog } from "./settings-dialog.ts";
import { RankDialog } from "./rank-dialog.ts";
import { GamePageUI } from "./game-page.ts";
import { DailyProgressManager } from "../game/daily-progress.ts";
import { getRankSync } from "../game/rank-sync.ts";
import { TrainingAudio } from "../core/training-audio.ts";
import { enableShareMenu, shareGame, showHint } from "./wx-actions.ts";
import {
    clearPrivacyPresenter,
    primePrivacyAuthorization,
    setPrivacyPresenter,
} from "../platform/wx-privacy.ts";
import type { PrivacyRequester } from "../platform/wx-privacy.ts";
import { PrivacyDialog } from "./privacy-dialog.ts";

const { ccclass } = _decorator;

const SHARE_TITLE = "清醒活到老";
// 相对代码包根目录，由 pack:wechat 从 share/share-card.png 复制，避免网络图片分享失败。
const SHARE_IMAGE_PATH = "share-card.png";

@ccclass("HomeUI")
export class HomeUI extends Component {
    private readonly store = new SettingsStore();
    private dialog: SettingsDialog | null = null;
    private rankDialog: RankDialog | null = null;
    private privacyDialog: PrivacyDialog | null = null;
    private readonly privacyPresenter = (requester: PrivacyRequester): void => {
        this.presentPrivacy(requester);
    };
    private freeChallengeDialog: DebugGameDialog | null = null;
    private rootNode: Node | null = null;
    private gameNode: Node | null = null;
    private audio: TrainingAudio | null = null;
    private readonly rankSync = getRankSync();

    onLoad(): void {
        this.audio = new TrainingAudio(this.node);
        this.buildRoot();
        enableShareMenu({ title: SHARE_TITLE, imageUrl: SHARE_IMAGE_PATH });
        // 冷启动与重新打开小游戏时，立即上传历史榜待同步累计分。
        this.rankSync.syncWeekly();
        void this.rankSync.flushHistory();
        // 好友关系与分数写入同属隐私接口，先注册弹窗并完成一次授权，
        // 避免开放数据域在用户打开榜单前被 errno 1026 拦截。
        setPrivacyPresenter(this.privacyPresenter);
        primePrivacyAuthorization();
        game.on(Game.EVENT_SHOW, this.onAppShow, this);
    }

    onDestroy(): void {
        clearPrivacyPresenter(this.privacyPresenter);
        game.off(Game.EVENT_SHOW, this.onAppShow, this);
        this.audio?.dispose();
        this.audio = null;
    }

    private presentPrivacy(requester: PrivacyRequester): void {
        const current = this.privacyDialog;
        if (current !== null && current.isOpen()) {
            current.attach(requester);
            return;
        }
        const dialog = new PrivacyDialog(this.node, requester, {
            onClosed: () => {
                if (this.privacyDialog === dialog) this.privacyDialog = null;
            },
        });
        this.privacyDialog = dialog;
        dialog.open();
    }

    private onAppShow(): void {
        this.rankSync.syncWeekly();
        void this.rankSync.flushHistory();
    }

    private rebuild(): void {
        this.rootNode?.destroy();
        // 从训练页返回时游戏页会清空全局展示方，这里重新接管剩余首页的生命周期。
        setPrivacyPresenter(this.privacyPresenter);
        this.rootNode = null;
        this.buildRoot();
    }

    private openSettings(): void {
        if (this.dialog !== null && this.dialog.isOpen()) return;
        let fontChanged = false;
        const dialog = new SettingsDialog(this.node, this.store, {
            onFontScaleChanged: () => {
                // 字体变更推迟到对话框关闭后再重建，避免首页根节点盖住仍打开的对话框。
                fontChanged = true;
            },
            onVolumeChanged: () => {
                // 拖动滑块期间即时同步音量，无需等待关闭对话框。
                this.audio?.syncVolumes();
            },
            onClosed: () => {
                if (this.dialog === dialog) this.dialog = null;
                this.audio?.syncVolumes();
                if (fontChanged) {
                    fontChanged = false;
                    this.rebuild();
                }
            },
        });
        this.dialog = dialog;
        dialog.open();
    }

    private startTraining(): void {
        if (this.gameNode !== null) return;
        this.audio?.startMusic();
        this.rootNode?.destroy();
        this.rootNode = null;
        const node = addNode(this.node, "game-page", 0, 0, 0, 0);
        const page = node.addComponent(GamePageUI);
        const challenge = new DailyProgressManager().nextChallenge();
        page.open({
            gameId: challenge.gameId,
            difficulty: challenge.difficulty,
            audio: this.audio,
            onHome: () => {
                this.audio?.stopMusic();
                node.destroy();
                this.gameNode = null;
                this.rebuild();
            },
        });
        this.gameNode = node;
    }

    private openRanking(): void {
        if (this.rankDialog !== null && this.rankDialog.isOpen()) return;
        this.rankDialog = new RankDialog(this.node, {
            onClosed: () => {
                this.rankDialog = null;
            },
        });
        this.rankDialog.open();
    }

    private buildRoot(): void {
        new DailyProgressManager().getSnapshot();
        const root = addNode(this.node, "home-root", 0, 0, 0, 0);
        root.setSiblingIndex(0);
        const widget = root.addComponent(Widget);
        widget.isAlignLeft = true;
        widget.isAlignRight = true;
        widget.isAlignTop = true;
        widget.isAlignBottom = true;
        widget.left = 0;
        widget.right = 0;
        widget.top = 0;
        widget.bottom = 0;
        this.rootNode = root;
        this.paintBackground(root);
        this.paintSettingsPill(root);
        this.paintLogo(root);
        this.paintActions(root);
    }

    private paintBackground(root: Node): void {
        const backdrop = addGraphics(root, 4000, 1400, 0, 0);
        backdrop.fillColor = CREAM;
        backdrop.rect(-2000, -700, 4000, 1400);
        backdrop.fill();

        const bubble = addGraphics(root, 430, 430, 300, 602);
        bubble.fillColor = PEACH;
        bubble.circle(0, 0, 215);
        bubble.fill();

        const ring = addGraphics(root, 230, 230, 290, 580);
        ring.strokeColor = SAND;
        ring.lineWidth = 4;
        ring.circle(0, 0, 113);
        ring.stroke();

        const ground = addGraphics(root, 1000, 520, 0, -637);
        ground.fillColor = FOG;
        ground.ellipse(0, 0, 500, 260);
        ground.fill();
    }

    private paintSettingsPill(root: Node): void {
        const pill = addButton(root, "settings-button", 188, 104, -186, 559, {
            radius: 52,
            fill: WHITE,
            stroke: BAR_BORDER,
            strokeWidth: 2,
            onPress: () => this.openSettings(),
        });
        const gear = addGraphics(pill, 44, 44, -46, 0);
        drawGearIcon(gear, 44, INK);
        addLabel(pill, "设置", 32, INK, 24, 0);
    }

    private paintLogo(root: Node): void {
        addTitle(root, 0, 195, 88);
        addLabel(root, "开心快乐每一天", 36, BROWN, 0, 119);
    }

    private paintActions(root: Node): void {
        // 训练与自由挑战沿用下方分享、排行榜的列宽与列位，形成两行两列对称布局。
        const train = addButton(root, "start-button", 268, 112, -146, -385, {
            radius: 22,
            fill: ORANGE,
            onPress: () => this.startTraining(),
        });
        addLabel(train, "开始训练", 44, WHITE, 0, 0, { bold: true });

        const free = addButton(
            root,
            "free-challenge-button",
            268,
            112,
            146,
            -385,
            {
                radius: 22,
                fill: WHITE,
                stroke: ORANGE,
                strokeWidth: 2,
                onPress: () => this.openFreeChallenge(),
            },
        );
        addLabel(free, "自由挑战", 44, ORANGE, 0, 0, { bold: true });

        const share = addButton(root, "share-button", 268, 112, -146, -539, {
            radius: 22,
            fill: WHITE,
            stroke: ORANGE,
            strokeWidth: 2,
            onPress: () => shareGame(SHARE_TITLE, showHint, SHARE_IMAGE_PATH),
        });
        const shareIcon = addGraphics(share, 38, 38, -46, 0);
        drawShareIcon(shareIcon, 38, ORANGE);
        addLabel(share, "分享", 40, ORANGE, 25, 0);

        const ranking = addButton(root, "ranking-button", 268, 112, 146, -539, {
            radius: 22,
            fill: WHITE,
            stroke: ORANGE,
            strokeWidth: 2,
            onPress: () => this.openRanking(),
        });
        const rankingIcon = addGraphics(ranking, 38, 38, -66, 0);
        drawRankingIcon(rankingIcon, 38, ORANGE);
        addLabel(ranking, "排行榜", 40, ORANGE, 25, 0);
    }

    private openFreeChallenge(): void {
        if (
            this.freeChallengeDialog !== null &&
            this.freeChallengeDialog.isOpen()
        )
            return;
        this.freeChallengeDialog = new DebugGameDialog(this.node, {
            onSelect: (selection) =>
                this.startFreeChallenge(selection.gameId, selection.difficulty),
            onClosed: () => {
                this.freeChallengeDialog = null;
            },
        });
        this.freeChallengeDialog.open();
    }

    private startFreeChallenge(
        gameId: GameId,
        difficulty: DifficultyLevel,
    ): void {
        if (this.gameNode !== null) return;
        this.audio?.startMusic();
        this.rootNode?.destroy();
        this.rootNode = null;
        const node = addNode(this.node, "game-page", 0, 0, 0, 0);
        const page = node.addComponent(GamePageUI);
        page.open({
            gameId,
            difficulty,
            trackProgress: false,
            audio: this.audio,
            onHome: () => {
                this.audio?.stopMusic();
                node.destroy();
                this.gameNode = null;
                this.rebuild();
            },
        });
        this.gameNode = node;
    }
}
