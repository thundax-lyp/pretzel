import {
    Color,
    Component,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    RichText,
    Sprite,
    UITransform,
    _decorator,
    view,
} from "cc";
import { GAME_NAMES } from "../data/game-config.ts";
import type {
    GameId,
    GameResult,
    DifficultyLevel,
} from "../data/game-config.ts";
import { createBrainGame } from "../game/game-factory.ts";
import { pickNextGame } from "../game/game-picker.ts";
import { DifficultyManager } from "../game/difficulty-manager.ts";
import {
    DailyProgressManager,
    type DailyChallenge,
} from "../game/daily-progress.ts";
import { GameManager } from "../core/game-manager.ts";
import { getRankSync } from "../game/rank-sync.ts";
import {
    clearPrivacyPresenter,
    setPrivacyPresenter,
} from "../platform/wx-privacy.ts";
import type { PrivacyRequester } from "../platform/wx-privacy.ts";
import { PrivacyDialog } from "./privacy-dialog.ts";
import {
    MEMORY_FLIP_LAYOUTS,
    MemoryFlipGame,
} from "../mini-games/memory-flip/memory-flip-game.ts";
import { buildDeck } from "../mini-games/memory-flip/deck.ts";
import { registerBuiltInGames } from "../mini-games/register-games.ts";
import { MemoryFlipBoard } from "./memory-flip-board.ts";
import { loadAnimalPortraitFrames } from "./animal-portrait-frames.ts";
import {
    SEQUENCE_TRACE_LIMITS,
    SequenceTraceGame,
} from "../mini-games/sequence-trace/sequence-trace-game.ts";
import { buildSequence } from "../mini-games/sequence-trace/sequence.ts";
import { SequenceTraceBoard } from "./sequence-trace-board.ts";
import {
    SCHULTE_LIMITS,
    SchulteGame,
} from "../mini-games/schulte/schulte-game.ts";
import { buildSchulteGrid } from "../mini-games/schulte/schulte-grid.ts";
import { SchulteBoard } from "./schulte-board.ts";
import { StroopGame } from "../mini-games/stroop/stroop-game.ts";
import {
    buildStroopQuestions,
    STROOP_LIMITS,
} from "../mini-games/stroop/stroop-questions.ts";
import { StroopBoard } from "./stroop-board.ts";
import {
    REACTION_TIME_LIMIT_MS,
    ReactionGame,
} from "../mini-games/reaction/reaction-game.ts";
import { ReactionBoard } from "./reaction-board.ts";
import {
    NumberSeriesGame,
    SERIES_TIME_LIMITS,
    SERIES_TIME_WARN_MS,
} from "../mini-games/series/number-series-game.ts";
import { buildNumberSeries } from "../mini-games/series/number-series.ts";
import { NumberSeriesBoard } from "./number-series-board.ts";
import {
    ARITHMETIC_TIME_LIMITS,
    ARITHMETIC_TIME_WARN_MS,
    buildArithmeticQuestions,
} from "../mini-games/arithmetic/arithmetic.ts";
import { ArithmeticGame } from "../mini-games/arithmetic/arithmetic-game.ts";
import { ArithmeticBoard } from "./arithmetic-board.ts";
import {
    buildColorPlateQuestions,
    COLOR_PLATE_LIMITS,
    colorPlateWarnMs,
} from "../mini-games/color-plate/color-plate.ts";
import { ColorPlateGame } from "../mini-games/color-plate/color-plate-game.ts";
import { ColorPlateBoard } from "./color-plate-board.ts";
import { buildWordSet } from "../mini-games/words/word-set.ts";
import { WordRecallGame } from "../mini-games/words/word-recall-game.ts";
import { WordRecallBoard } from "./word-recall-board.ts";
import { generateMaze, MAZE_LIMITS } from "../mini-games/maze/maze.ts";
import { MazeGame } from "../mini-games/maze/maze-game.ts";
import {
    buildRotationQuestions,
    ROTATION_LIMITS,
} from "../mini-games/rotation/rotation-questions.ts";
import { RotationGame } from "../mini-games/rotation/rotation-game.ts";
import { RotationBoard } from "./rotation-board.ts";
import { SevenSecondMemoryGame } from "../mini-games/seven-second-memory/seven-second-memory-game.ts";
import { buildSevenSecondMemoryRound } from "../mini-games/seven-second-memory/round.ts";
import {
    SEVEN_SECOND_MEMORY_IMAGE_TOP_Y,
    SevenSecondMemoryBoard,
} from "./seven-second-memory-board.ts";
import { loadSevenSecondMemoryFrame } from "./seven-second-memory-frames.ts";
import type { TrainingAudio } from "../core/training-audio.ts";
import { MazeBoard } from "./maze-board.ts";
import {
    FIND_DIFFERENCE_LIMITS,
    FindDifferenceGame,
} from "../mini-games/find-difference/find-difference-game.ts";
import { buildFindDifferenceQuestion } from "../mini-games/find-difference/find-difference-pool.ts";
import {
    FindDifferenceBoard,
    loadFindDifferenceFrames,
} from "./find-difference-board.ts";
import { GameSettingsDialog } from "./game-settings-dialog.ts";
import {
    PET_WHACK_LIMITS,
    PET_WHACK_WARN_MS,
} from "../mini-games/pet-whack/pet-whack-setup.ts";
import { PetWhackGame } from "../mini-games/pet-whack/pet-whack-game.ts";
import { PetWhackBoard } from "./pet-whack-board.ts";
import {
    CODEBREAKER_LIMITS,
    CodebreakerGame,
} from "../mini-games/codebreaker/codebreaker-game.ts";
import { CodebreakerBoard } from "./codebreaker-board.ts";
import {
    COLOR_HUNT_LIMITS,
    ColorHuntGame,
} from "../mini-games/color-hunt/color-hunt-game.ts";
import { ColorHuntBoard } from "./color-hunt-board.ts";
import { ResultDialog } from "./result-dialog.ts";
import { RankDialog } from "./rank-dialog.ts";
import { SettingsStore } from "./settings-store.ts";
import { computePageScale, PAGE_CONTENT_WIDTH } from "./dialog-fit.ts";
import { showToast } from "./dialog-frame.ts";
import { shareGame } from "./wx-actions.ts";
import {
    addButton,
    addGraphics,
    addLabel,
    addNode,
    BAR_BORDER,
    INK,
    ORANGE,
    scaleFontSize,
    WHITE,
} from "./ui-builder.ts";
import { drawGearIcon } from "./icons.ts";
import { formatTimerSeconds, isTimerUrgent } from "./timer-display.ts";

const { ccclass } = _decorator;

const TEXT_MUTED = new Color().fromHEX("#8A7560");
const TIMER_FILL = new Color().fromHEX("#FFB020");
const WARN_TEXT = new Color().fromHEX("#E25B4A");
const AREA_BORDER = new Color().fromHEX("#E3D3BE");
const SAFE_TEXT = new Color().fromHEX("#C9B69C");
const DECO = new Color(255, 241, 227, 140);
const ROW_BORDER = new Color().fromHEX("#EFE3D2");

const BAR_WIDTH = PAGE_CONTENT_WIDTH;
const HALF_BAR = BAR_WIDTH / 2;

// 玩法页顶部状态与底部提示按适老化要求统一放大一倍，字号与行高集中在此维护。
const SCORE_LABEL_SIZE = 52;
const SCORE_LABEL_LINE_HEIGHT = 65;
const SCORE_ROW_SCREEN_Y = 559;
const TIMER_LABEL_SIZE = 52;
const TIMER_LABEL_LINE_HEIGHT = 62;
const TIMER_LABEL_WIDTH = 340;
const TIMER_SECONDS_SIZE = 72;
const TIMER_SECONDS_LINE_HEIGHT = 86;
const TIMER_ROW_SCREEN_Y = 462;
const TRACK_SCREEN_Y = 420;
const BOARD_TOP_SCREEN_Y = TRACK_SCREEN_Y - 8;
const LEGACY_BOARD_TOP_SCREEN_Y = 337;
const FOOTER_LEFT_EDGE = -HALF_BAR;
const FOOTER_WIDTH = 690;
const FOOTER_LINE_GAP = 12;
const FOOTER_BOTTOM_MARGIN = 8;
const BOARD_FOOTER_GAP = 8;

interface BoardBounds {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
}

function hasVisibleRenderer(node: Node): boolean {
    return (
        node.getComponent(Graphics) !== null ||
        node.getComponent(Label) !== null ||
        node.getComponent(Sprite) !== null ||
        node.getComponent(RichText) !== null
    );
}

function measureBoardBounds(root: Node): BoardBounds | null {
    const bounds: BoardBounds = {
        minX: Infinity,
        maxX: -Infinity,
        minY: Infinity,
        maxY: -Infinity,
    };
    const visit = (
        node: Node,
        originX: number,
        originY: number,
        scaleX: number,
        scaleY: number,
    ): void => {
        for (const child of node.children) {
            const x = originX + child.position.x * scaleX;
            const y = originY + child.position.y * scaleY;
            const sx = scaleX * child.scale.x;
            const sy = scaleY * child.scale.y;
            const ui = child.getComponent(UITransform);
            if (
                ui !== null &&
                ui.width > 0 &&
                ui.height > 0 &&
                hasVisibleRenderer(child)
            ) {
                const left = x - ui.anchorX * ui.width * sx;
                const right = x + (1 - ui.anchorX) * ui.width * sx;
                const bottom = y - ui.anchorY * ui.height * sy;
                const top = y + (1 - ui.anchorY) * ui.height * sy;
                bounds.minX = Math.min(bounds.minX, left);
                bounds.maxX = Math.max(bounds.maxX, right);
                bounds.minY = Math.min(bounds.minY, bottom);
                bounds.maxY = Math.max(bounds.maxY, top);
            }
            visit(child, x, y, sx, sy);
        }
    };
    visit(root, 0, 0, 1, 1);
    if (!Number.isFinite(bounds.minX) || bounds.maxY <= bounds.minY)
        return null;
    return bounds;
}

interface PageFooterLine {
    text: string;
    size: number;
    color: Color;
}

interface PageLayout {
    frame: boolean;
    statusPanel: boolean;
    timerLabel: string;
    timerPrefix: string;
    footerLines: PageFooterLine[];
}

const PAGE_LAYOUTS: Partial<Record<GameId, PageLayout>> = {
    G01: {
        frame: true,
        statusPanel: true,
        timerLabel: "剩余时间",
        timerPrefix: "",
        footerLines: [
            {
                text: "训练过程中不展示任何广告",
                size: 48,
                color: SAFE_TEXT,
            },
        ],
    },
    G02: {
        frame: false,
        statusPanel: false,
        timerLabel: "剩余时间",
        timerPrefix: "",
        footerLines: [
            {
                text: "按提示顺序点击方格，\n点错一次本局即结束",
                size: 56,
                color: TEXT_MUTED,
            },
        ],
    },
    G03: {
        frame: false,
        statusPanel: false,
        timerLabel: "剩余时间",
        timerPrefix: "",
        footerLines: [
            {
                text: "按 1 → 2 → 3 的顺序\n从小到大点击",
                size: 56,
                color: TEXT_MUTED,
            },
            {
                text: "点错不判负，\n只罚 1 秒，别着急",
                size: 52,
                color: new Color().fromHEX("#B9A78F"),
            },
        ],
    },
    G04: {
        frame: false,
        statusPanel: false,
        timerLabel: "本题剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "连续答对全部题目即可过关\n看清「字的颜色」再作答",
                size: 56,
                color: TEXT_MUTED,
            },
            {
                text: "每题限时，超时本局结束",
                size: 52,
                color: new Color().fromHEX("#A89680"),
            },
        ],
    },
    G05: {
        frame: false,
        statusPanel: false,
        timerLabel: "第1轮 / 共3轮",
        timerPrefix: "剩余 ",
        footerLines: [
            {
                text: "红灯时耐心等待，\n变绿后立即点击",
                size: 56,
                color: TEXT_MUTED,
            },
            {
                text: "3 轮取平均 · 误点扣 10 秒\n提前点击仅重测本轮",
                size: 52,
                color: new Color().fromHEX("#A89680"),
            },
        ],
    },
    G06: {
        frame: false,
        statusPanel: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "先找出数字之间的规律，\n再点下面的答案",
                size: 56,
                color: TEXT_MUTED,
            },
            {
                text: "点中选项即判定 · 限时\n按难度从 35 秒递减到 10 秒",
                size: 52,
                color: new Color().fromHEX("#A89680"),
            },
        ],
    },
    G07: {
        frame: false,
        statusPanel: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "算好了就点下面的答案，\n答对自动出下一题",
                size: 56,
                color: TEXT_MUTED,
            },
            {
                text: "答错扣 2 秒 · 限时按难度\n从 120 秒递减到 70 秒",
                size: 52,
                color: new Color().fromHEX("#A89680"),
            },
        ],
    },
    G08: {
        frame: false,
        statusPanel: false,
        timerLabel: "本题剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "图中藏着 1 个数字，\n看清楚了就点下面的答案",
                size: 54,
                color: TEXT_MUTED,
            },
        ],
    },
    G09: {
        frame: false,
        statusPanel: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "漏选或选错都算错，\n全部选对才过关",
                size: 52,
                color: new Color().fromHEX("#A89680"),
            },
        ],
    },
    G10: {
        frame: false,
        statusPanel: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "拐角会自动吸住，\n手抖也画不出墙",
                size: 56,
                color: new Color().fromHEX("#7A6A57"),
            },
            {
                text: "手指一直按着别松开，\n走到小房子就过关",
                size: 50,
                color: new Color().fromHEX("#A89680"),
            },
        ],
    },
    G11: {
        frame: false,
        statusPanel: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "点任意一幅图上不一样的地方\n找对会用红圈标出来",
                size: 52,
                color: new Color().fromHEX("#A89680"),
            },
        ],
    },
    G12: {
        frame: false,
        statusPanel: false,
        timerLabel: "本题剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "看清箭头和指令，\n转完后点下面的方向",
                size: 52,
                color: new Color().fromHEX("#A89680"),
            },
        ],
    },
    G13: {
        frame: false,
        statusPanel: false,
        timerLabel: "开始倒计时",
        timerPrefix: "",
        footerLines: [
            {
                text: "看图只有 10 秒，\n答错会继续下一题",
                size: 52,
                color: TEXT_MUTED,
            },
            {
                text: "5 题共用本局倒计时，\n全部答对即可过关",
                size: 52,
                color: new Color().fromHEX("#A89680"),
            },
        ],
    },
    G14: {
        frame: false,
        statusPanel: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "拍中 10 只\n温顺的小动物就过关",
                size: 56,
                color: TEXT_MUTED,
            },
            {
                text: "拍错会咬人的动物扣 5 秒 ·\n点空洞不扣时间",
                size: 52,
                color: new Color().fromHEX("#A89680"),
            },
        ],
    },
    G15: {
        frame: false,
        statusPanel: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "根据上方提示推理出 4 位密码\n输满 4 位数字点【开锁】",
                size: 52,
                color: TEXT_MUTED,
            },
            {
                text: "猜中即过关 · 答错扣 10 秒\n倒计时结束前完成",
                size: 50,
                color: new Color().fromHEX("#A89680"),
            },
        ],
    },
    G16: {
        frame: false,
        statusPanel: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "找出颜色不一样的色块\n全部点出就过关",
                size: 52,
                color: TEXT_MUTED,
            },
            {
                text: "点错普通块会扣 10 秒\n多看几眼再点",
                size: 50,
                color: new Color().fromHEX("#A89680"),
            },
        ],
    },
};

const DEFAULT_LAYOUT: PageLayout = {
    frame: true,
    statusPanel: true,
    timerLabel: "剩余时间",
    timerPrefix: "",
    footerLines: [
        {
            text: "训练过程中不展示任何广告",
            size: 48,
            color: SAFE_TEXT,
        },
    ],
};

export const PLAYABLE_GAMES: GameId[] = [
    "G01",
    "G02",
    "G03",
    "G04",
    "G05",
    "G06",
    "G07",
    "G08",
    "G09",
    "G10",
    "G11",
    "G12",
    "G13",
    "G14",
    "G15",
    "G16",
];

interface PlayableGame {
    start(): void;
    pause(): void;
    resume(): void;
    destroy(): void;
    finish(): GameResult;
    getRemainingMs(): number;
    update?(): void;
}

export interface GamePageOptions {
    gameId: GameId;
    difficulty: DifficultyLevel;
    /** 默认 true：正式训练计入每日进度；debug 手动选局传 false 保持原随机行为 */
    trackProgress?: boolean;
    /** 训练流程音频：背景音乐在开始训练时播放，胜负音效随结果触发 */
    audio?: TrainingAudio | null;
    onHome?: () => void;
    onFinish?: (result: GameResult) => void;
}

@ccclass("GamePageUI")
export class GamePageUI extends Component {
    private readonly manager = new GameManager();
    private readonly rankSync = getRankSync();
    private readonly daily = new DailyProgressManager();
    private options: GamePageOptions | null = null;
    private game: PlayableGame | null = null;
    private board: { dispose(): void; update?(): void } | null = null;
    private boardNode: Node | null = null;
    private rootNode: Node | null = null;
    private pageNode: Node | null = null;
    private contentNode: Node | null = null;
    private timerFill: Graphics | null = null;
    private secondsLabel: Label | null = null;
    private timerLabelRef: Label | null = null;
    private timerPrefix = "";
    private penaltyFlashTimer: ReturnType<typeof setTimeout> | null = null;
    private statusLabel: Label | null = null;
    private scoreLabel: Label | null = null;
    private settingsDialog: GameSettingsDialog | null = null;
    private resultDialog: ResultDialog | null = null;
    private rankDialog: RankDialog | null = null;
    private privacyDialog: PrivacyDialog | null = null;
    private readonly privacyPresenter = (requester: PrivacyRequester): void => {
        this.presentPrivacy(requester);
    };
    private pendingNextGameId: GameId | null = null;
    private pendingNextDifficulty: DifficultyLevel | null = null;
    private ended = false;
    private roundVersion = 0;
    private lastFindDifferenceId: string | null = null;
    private timeLimitMs = 1;
    private timerWarnMs = 0;
    private lastRatio = -1;
    private lastSecond = -1;
    private lastUrgent = false;
    private pageScale = 1;
    private footerTopY = -HALF_BAR;
    private readonly headerScreenNodes: Array<{
        node: Node;
        screenY: number;
    }> = [];
    private readonly contentShiftNodes: Array<{
        node: Node;
        baseY: number;
    }> = [];

    open(options: GamePageOptions): void {
        this.options = options;
        this.lastFindDifferenceId = null;
        if (options.trackProgress !== false) {
            this.manager.restoreSessionScore();
        }
        this.buildUi();
        this.beginRound();
    }

    onLoad(): void {
        view.on("canvas-resize", this.fitPage, this);
        setPrivacyPresenter(this.privacyPresenter);
    }

    update(): void {
        if (this.ended || this.game === null) return;
        this.game.update?.();
        this.board?.update?.();
        const remaining = this.game.getRemainingMs();
        this.renderTimer(remaining);
        if (remaining <= 0) this.finish();
    }

    onDestroy(): void {
        view.off("canvas-resize", this.fitPage, this);
        clearPrivacyPresenter(this.privacyPresenter);
        if (this.penaltyFlashTimer !== null)
            clearTimeout(this.penaltyFlashTimer);
        this.penaltyFlashTimer = null;
        this.roundVersion += 1;
        this.board?.dispose();
        this.board = null;
        this.game?.destroy();
        this.game = null;
        if (this.options?.trackProgress !== false) {
            this.manager.commitSessionScore();
        }
    }

    private presentPrivacy(requester: PrivacyRequester): void {
        const current = this.privacyDialog;
        if (current !== null && current.isOpen()) {
            current.attach(requester);
            return;
        }
        // 隐私弹窗期间暂停本局，避免倒计时被授权流程消耗。
        if (!this.ended) this.game?.pause();
        const dialog = new PrivacyDialog(this.node, requester, {
            onClosed: () => {
                if (this.privacyDialog === dialog) this.privacyDialog = null;
                if (!this.ended) this.game?.resume();
            },
        });
        this.privacyDialog = dialog;
        dialog.open();
    }

    private fitPage(): void {
        const page = this.pageNode;
        if (page === null || !page.isValid) return;
        const pageScale = computePageScale(
            BAR_WIDTH,
            view.getVisibleSize().width,
        );
        this.pageScale = pageScale;
        page.setScale(pageScale, pageScale, 1);
        this.applyResponsiveLayout();
    }

    /** 头部按屏幕坐标定位，内容区随头部底边同步上移，保持各机型比例一致。 */
    private applyResponsiveLayout(): void {
        const scale = this.pageScale;
        for (const item of this.headerScreenNodes) {
            item.node.setPosition(
                item.node.position.x,
                item.screenY / scale,
                item.node.position.z,
            );
        }
        const shift = BOARD_TOP_SCREEN_Y / scale - LEGACY_BOARD_TOP_SCREEN_Y;
        for (const item of this.contentShiftNodes) {
            item.node.setPosition(
                item.node.position.x,
                item.baseY + shift,
                item.node.position.z,
            );
        }
    }

    /** 按页脚实际占位收缩或平移玩法内容，避免放大后的提示文字与棋盘重叠。 */
    private fitBoardContent(): void {
        const boardNode = this.boardNode;
        const content = this.contentNode;
        if (boardNode === null || content === null) return;
        const bounds = measureBoardBounds(boardNode);
        if (bounds === null) return;
        const availTop = BOARD_TOP_SCREEN_Y / this.pageScale;
        const availBottom = this.footerTopY - BOARD_FOOTER_GAP;
        const availHeight = availTop - availBottom;
        const boardHeight = bounds.maxY - bounds.minY;
        if (boardHeight <= 0 || availHeight <= 0) return;
        const baseOffsetY = content.position.y + boardNode.position.y;
        const boundsTop = bounds.maxY + baseOffsetY;
        const boundsBottom = bounds.minY + baseOffsetY;
        if (boardHeight <= availHeight) {
            let offsetY = 0;
            if (boundsBottom < availBottom)
                offsetY = availBottom - boundsBottom;
            else if (boundsTop > availTop) offsetY = availTop - boundsTop;
            if (offsetY !== 0) {
                boardNode.setPosition(
                    boardNode.position.x,
                    boardNode.position.y + offsetY,
                    boardNode.position.z,
                );
            }
            return;
        }
        const scale = availHeight / boardHeight;
        const targetCenter = (availTop + availBottom) / 2;
        const currentCenter = (bounds.maxY + bounds.minY) / 2;
        boardNode.setScale(scale, scale, 1);
        boardNode.setPosition(
            0,
            targetCenter - content.position.y - currentCenter * scale,
            0,
        );
    }

    private buildUi(): void {
        const options = this.options;
        if (options === null) return;
        this.headerScreenNodes.length = 0;
        this.contentShiftNodes.length = 0;
        const layout = PAGE_LAYOUTS[options.gameId] ?? DEFAULT_LAYOUT;
        const root = addNode(this.node, "game-root", 0, 0, 0, 0);
        this.rootNode = root;

        const backdrop = addGraphics(root, 4000, 1400, 0, 0);
        backdrop.fillColor = new Color().fromHEX("#FAF7F2");
        backdrop.rect(-2000, -700, 4000, 1400);
        backdrop.fill();

        // 玩法内容整体挂在 page 下，按可见宽度等比收缩，窄屏手机不会左右裁切。
        const page = addNode(root, "page", 0, 0, 0, 0);
        this.pageNode = page;
        this.fitPage();

        const deco = addGraphics(page, 380, 380, 285, 547);
        deco.fillColor = DECO;
        deco.circle(0, 0, 190);
        deco.fill();

        const settings = addButton(
            root,
            "settings-button",
            188,
            104,
            -186,
            559,
            {
                radius: 52,
                fill: WHITE,
                stroke: BAR_BORDER,
                strokeWidth: 2,
                onPress: () => this.openSettings(),
            },
        );
        const gear = addGraphics(settings, 44, 44, -46, 0);
        drawGearIcon(gear, 44, INK);
        addLabel(settings, "设置", 32, INK, 24, 0);

        this.scoreLabel = addLabel(
            page,
            "0 分",
            SCORE_LABEL_SIZE,
            ORANGE,
            0,
            SCORE_ROW_SCREEN_Y / this.pageScale,
            {
                bold: true,
                lineHeight: SCORE_LABEL_LINE_HEIGHT,
            },
        );
        this.headerScreenNodes.push({
            node: this.scoreLabel.node,
            screenY: SCORE_ROW_SCREEN_Y,
        });

        this.timerLabelRef = addLabel(
            page,
            layout.timerLabel,
            TIMER_LABEL_SIZE,
            TEXT_MUTED,
            FOOTER_LEFT_EDGE + TIMER_LABEL_WIDTH / 2,
            TIMER_ROW_SCREEN_Y / this.pageScale,
            {
                width: TIMER_LABEL_WIDTH,
                lineHeight: TIMER_LABEL_LINE_HEIGHT,
            },
        );
        this.headerScreenNodes.push({
            node: this.timerLabelRef.node,
            screenY: TIMER_ROW_SCREEN_Y,
        });
        this.timerPrefix = layout.timerPrefix;
        this.secondsLabel = addLabel(
            page,
            "0 秒",
            TIMER_SECONDS_SIZE,
            INK,
            151,
            TIMER_ROW_SCREEN_Y / this.pageScale,
            {
                width: 360,
                bold: true,
                align: HorizontalTextAlignment.RIGHT,
                lineHeight: TIMER_SECONDS_LINE_HEIGHT,
            },
        );
        this.headerScreenNodes.push({
            node: this.secondsLabel.node,
            screenY: TIMER_ROW_SCREEN_Y,
        });

        const track = addGraphics(
            page,
            BAR_WIDTH,
            16,
            0,
            TRACK_SCREEN_Y / this.pageScale,
        );
        track.fillColor = ROW_BORDER;
        track.roundRect(-HALF_BAR, -8, BAR_WIDTH, 16, 8);
        track.fill();
        this.headerScreenNodes.push({
            node: track.node,
            screenY: TRACK_SCREEN_Y,
        });
        this.timerFill = addGraphics(
            page,
            BAR_WIDTH,
            16,
            0,
            TRACK_SCREEN_Y / this.pageScale,
        );
        this.headerScreenNodes.push({
            node: this.timerFill.node,
            screenY: TRACK_SCREEN_Y,
        });

        if (layout.frame) {
            const content = addGraphics(page, BAR_WIDTH, 688, 0, -33);
            content.fillColor = WHITE;
            content.strokeColor = AREA_BORDER;
            content.lineWidth = 3;
            content.roundRect(-HALF_BAR, -344, BAR_WIDTH, 688, 28);
            content.fill();
            content.stroke();
            this.contentNode = content.node;
            this.contentShiftNodes.push({
                node: content.node,
                baseY: -33,
            });
        } else {
            this.contentNode = addNode(page, "content", 0, 0, 0, 0);
            this.contentShiftNodes.push({
                node: this.contentNode,
                baseY: 0,
            });
        }

        if (layout.statusPanel) {
            const panel = addGraphics(page, BAR_WIDTH, 132, 0, -511);
            panel.fillColor = new Color().fromHEX("#FFFDFA");
            panel.strokeColor = AREA_BORDER;
            panel.lineWidth = 3;
            panel.roundRect(-HALF_BAR, -66, BAR_WIDTH, 132, 66);
            panel.fill();
            panel.stroke();
            this.contentShiftNodes.push({
                node: panel.node,
                baseY: -511,
            });
            this.statusLabel = addLabel(
                panel.node,
                "准备开始…",
                30,
                TEXT_MUTED,
                0,
                0,
                {
                    width: 600,
                },
            );
        } else {
            this.statusLabel = null;
        }
        this.applyResponsiveLayout();

        const visible = view.getVisibleSize();
        // 刘海屏与手势条机型在底部保留安全距离，16:9 机型沿用原底边距。
        const aspect = visible.width / visible.height;
        const bottomMarginWorld = aspect < 0.52 ? 56 : FOOTER_BOTTOM_MARGIN;
        const footerBottom =
            -(visible.height / 2 - bottomMarginWorld) / this.pageScale;
        const footerBlocks = layout.footerLines.map((line) => {
            const lineCount = line.text.split("\n").length;
            const lineHeight = Math.round(line.size * 1.2);
            return {
                line,
                lineCount,
                lineHeight,
                height: lineCount * scaleFontSize(lineHeight),
            };
        });
        let cursor = footerBottom;
        for (let index = footerBlocks.length - 1; index >= 0; index -= 1) {
            const block = footerBlocks[index];
            addLabel(
                page,
                block.line.text,
                block.line.size,
                block.line.color,
                FOOTER_LEFT_EDGE + FOOTER_WIDTH / 2,
                cursor + block.height / 2,
                {
                    width: FOOTER_WIDTH,
                    height: block.lineHeight * block.lineCount,
                    lineHeight: block.lineHeight,
                },
            );
            cursor += block.height + FOOTER_LINE_GAP;
        }
        this.footerTopY = cursor - FOOTER_LINE_GAP;

        this.updateScoreLabel();
    }

    private beginRound(): void {
        const options = this.options;
        if (options === null) return;
        const roundVersion = ++this.roundVersion;
        registerBuiltInGames();
        this.ended = false;
        this.lastRatio = -1;
        this.lastSecond = -1;
        this.timerWarnMs = 0;
        if (this.penaltyFlashTimer !== null)
            clearTimeout(this.penaltyFlashTimer);
        this.penaltyFlashTimer = null;
        this.closeResultDialog();
        this.board?.dispose();
        this.board = null;
        this.boardNode?.destroy();
        this.boardNode = null;
        this.game?.destroy();
        this.game = null;

        try {
            if (options.gameId === "G01") {
                this.setStatus("动物图案加载中…");
                void this.startMemoryFlip(
                    options.difficulty,
                    roundVersion,
                ).catch(() => {
                    if (!this.isCurrentRound(roundVersion)) return;
                    this.ended = true;
                    this.setStatus("玩法加载失败");
                    this.openResultDialog(
                        undefined,
                        "玩法加载失败，请稍后再试",
                    );
                });
            } else if (options.gameId === "G02") {
                this.startSequenceTrace(options.difficulty);
            } else if (options.gameId === "G03") {
                this.startSchulte(options.difficulty);
            } else if (options.gameId === "G04") {
                this.startStroop(options.difficulty);
            } else if (options.gameId === "G05") {
                this.startReaction(options.difficulty);
            } else if (options.gameId === "G06") {
                this.startNumberSeries(options.difficulty);
            } else if (options.gameId === "G07") {
                this.startArithmetic(options.difficulty);
            } else if (options.gameId === "G08") {
                this.startColorPlate(options.difficulty);
            } else if (options.gameId === "G09") {
                this.setStatus("动物图案加载中…");
                void this.startWordRecall(
                    options.difficulty,
                    roundVersion,
                ).catch(() => {
                    if (!this.isCurrentRound(roundVersion)) return;
                    this.ended = true;
                    this.setStatus("玩法加载失败");
                    this.openResultDialog(
                        undefined,
                        "玩法加载失败，请稍后再试",
                    );
                });
            } else if (options.gameId === "G10") {
                this.startMaze(options.difficulty);
            } else if (options.gameId === "G11") {
                void this.startFindDifference(
                    options.difficulty,
                    roundVersion,
                ).catch(() => {
                    if (!this.isCurrentRound(roundVersion)) return;
                    this.ended = true;
                    this.setStatus("玩法加载失败");
                    this.openResultDialog(
                        undefined,
                        "玩法加载失败，请稍后再试",
                    );
                });
            } else if (options.gameId === "G12") {
                this.startRotation(options.difficulty);
            } else if (options.gameId === "G13") {
                void this.startSevenSecondMemory(
                    options.difficulty,
                    roundVersion,
                ).catch(() => {
                    if (!this.isCurrentRound(roundVersion)) return;
                    this.ended = true;
                    this.setStatus("玩法加载失败");
                    this.openResultDialog(
                        undefined,
                        "玩法加载失败，请稍后再试",
                    );
                });
            } else if (options.gameId === "G14") {
                this.setStatus("动物图案加载中…");
                void this.startPetWhack(options.difficulty, roundVersion).catch(
                    () => {
                        if (!this.isCurrentRound(roundVersion)) return;
                        this.ended = true;
                        this.setStatus("玩法加载失败");
                        this.openResultDialog(
                            undefined,
                            "玩法加载失败，请稍后再试",
                        );
                    },
                );
            } else if (options.gameId === "G15") {
                this.startCodebreaker(options.difficulty);
            } else if (options.gameId === "G16") {
                this.startColorHunt(options.difficulty);
            } else {
                throw new Error(`game not playable yet: ${options.gameId}`);
            }
        } catch {
            this.ended = true;
            this.setStatus("玩法加载失败");
            this.openResultDialog(undefined, "玩法加载失败，请稍后再试");
        }
    }

    private isCurrentRound(roundVersion: number): boolean {
        return roundVersion === this.roundVersion && this.node.isValid;
    }

    private async startMemoryFlip(
        difficulty: DifficultyLevel,
        roundVersion: number,
    ): Promise<void> {
        const frames = await loadAnimalPortraitFrames();
        if (!this.isCurrentRound(roundVersion)) return;
        const game = createBrainGame({
            gameId: "G01",
            difficulty,
        }) as MemoryFlipGame;
        const layout = MEMORY_FLIP_LAYOUTS[difficulty];
        const deck = buildDeck((layout.rows * layout.cols) / 2);
        game.loadDeck(deck);
        this.game = game;
        this.timeLimitMs = layout.timeLimitMs;
        const boardNode = this.ensureBoardNode();
        this.board = new MemoryFlipBoard(
            boardNode,
            game,
            deck,
            frames,
            layout.rows,
            layout.cols,
            {
                onStatus: (text) => this.setStatus(text),
                onSolved: () => this.finish(),
            },
        );
        game.start();
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("翻牌配对，找到相同的动物头像");
    }

    private startSequenceTrace(difficulty: DifficultyLevel): void {
        const game = createBrainGame({
            gameId: "G02",
            difficulty,
        }) as SequenceTraceGame;
        const limits = SEQUENCE_TRACE_LIMITS[difficulty];
        game.loadSequence(buildSequence(limits.steps, 9));
        this.game = game;
        this.timeLimitMs = limits.timeLimitMs;
        game.start();
        const boardNode = this.ensureBoardNode();
        this.board = new SequenceTraceBoard(boardNode, game, {
            onStatus: (text) => this.setStatus(text),
            onSolved: () => this.finish(),
            onFailed: () => this.finish(),
        });
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("2 秒后自动演示点亮顺序");
    }

    private ensureBoardNode(): Node {
        const content = this.contentNode;
        if (content === null) throw new Error("content area missing");
        const node = addNode(content, "board", 0, 0, 0, 0);
        this.boardNode = node;
        return node;
    }

    private startSchulte(difficulty: DifficultyLevel): void {
        const game = createBrainGame({
            gameId: "G03",
            difficulty,
        }) as SchulteGame;
        const limits = SCHULTE_LIMITS[difficulty];
        game.loadGrid(buildSchulteGrid(limits.size));
        this.game = game;
        this.timeLimitMs = limits.timeLimitMs;
        game.start();
        const boardNode = this.ensureBoardNode();
        this.board = new SchulteBoard(boardNode, game, {
            onSolved: () => this.finish(),
        });
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("按顺序点击数字");
    }

    private startStroop(difficulty: DifficultyLevel): void {
        const game = createBrainGame({
            gameId: "G04",
            difficulty,
        }) as StroopGame;
        const limits = STROOP_LIMITS[difficulty];
        game.loadQuestions(buildStroopQuestions(limits));
        this.game = game;
        this.timeLimitMs = limits.perQuestionMs;
        game.start();
        const boardNode = this.ensureBoardNode();
        this.board = new StroopBoard(boardNode, game, {
            onSolved: () => this.finish(),
            onFailed: () => this.finish(),
        });
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("看清字的颜色再作答");
    }

    private startReaction(difficulty: DifficultyLevel): void {
        const game = createBrainGame({
            gameId: "G05",
            difficulty,
        }) as ReactionGame;
        game.start();
        this.game = game;
        this.timeLimitMs = REACTION_TIME_LIMIT_MS;
        const boardNode = this.ensureBoardNode();
        this.board = new ReactionBoard(boardNode, game, {
            onSolved: () => this.finish(),
            onRoundLabel: (text) => this.setTimerLabel(text),
            onTimePenalty: (remainingMs) => {
                if (this.ended) return;
                this.renderTimer(remainingMs);
                if (remainingMs <= 0) this.finish();
            },
        });
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("红灯等待，变绿立即点击");
    }

    private startNumberSeries(difficulty: DifficultyLevel): void {
        const game = createBrainGame({
            gameId: "G06",
            difficulty,
        }) as NumberSeriesGame;
        game.loadSeries(buildNumberSeries(difficulty));
        this.game = game;
        this.timeLimitMs = SERIES_TIME_LIMITS[difficulty];
        this.timerWarnMs = SERIES_TIME_WARN_MS;
        game.start();
        const boardNode = this.ensureBoardNode();
        this.board = new NumberSeriesBoard(boardNode, game, {
            onSolved: () => this.finish(),
            onFailed: () => this.finish(),
        });
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("找出规律，填入缺少的数字");
    }

    private startArithmetic(difficulty: DifficultyLevel): void {
        const game = createBrainGame({
            gameId: "G07",
            difficulty,
        }) as ArithmeticGame;
        game.loadQuestions(buildArithmeticQuestions(difficulty));
        this.game = game;
        this.timeLimitMs = ARITHMETIC_TIME_LIMITS[difficulty];
        this.timerWarnMs = ARITHMETIC_TIME_WARN_MS;
        game.start();
        const boardNode = this.ensureBoardNode();
        this.board = new ArithmeticBoard(boardNode, game, {
            onSolved: () => this.finish(),
        });
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("算好了就点下面的答案");
    }

    private startColorPlate(difficulty: DifficultyLevel): void {
        const game = createBrainGame({
            gameId: "G08",
            difficulty,
        }) as ColorPlateGame;
        game.loadQuestions(buildColorPlateQuestions(difficulty));
        this.game = game;
        const perQuestionMs = COLOR_PLATE_LIMITS[difficulty].perQuestionMs;
        this.timeLimitMs = perQuestionMs;
        this.timerWarnMs = colorPlateWarnMs(perQuestionMs);
        game.start();
        const boardNode = this.ensureBoardNode();
        this.board = new ColorPlateBoard(boardNode, game, {
            onSolved: () => this.finish(),
            onFailed: () => this.finish(),
        });
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("图中藏着 1 个数字");
    }

    private async startWordRecall(
        difficulty: DifficultyLevel,
        roundVersion: number,
    ): Promise<void> {
        const frames = await loadAnimalPortraitFrames();
        if (!this.isCurrentRound(roundVersion)) return;
        const game = createBrainGame({
            gameId: "G09",
            difficulty,
        }) as WordRecallGame;
        game.loadWords(buildWordSet(difficulty));
        this.game = game;
        this.timeLimitMs = game.getTimeLimitMs();
        game.start();
        const boardNode = this.ensureBoardNode();
        this.board = new WordRecallBoard(boardNode, game, frames, {
            onSolved: () => this.finish(),
            onFailed: () => this.finish(),
        });
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("记住动物，再选出刚才出现过的名称");
    }

    private startRotation(difficulty: DifficultyLevel): void {
        const game = createBrainGame({
            gameId: "G12",
            difficulty,
        }) as RotationGame;
        const limits = ROTATION_LIMITS[difficulty];
        game.loadQuestions(buildRotationQuestions(difficulty));
        this.game = game;
        this.timeLimitMs = limits.perQuestionMs;
        game.start();
        const boardNode = this.ensureBoardNode();
        this.board = new RotationBoard(boardNode, game, {
            onSolved: () => this.finish(),
            onFailed: () => this.finish(),
        });
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("看清箭头，按指令转动后选出方向");
    }

    private async startSevenSecondMemory(
        difficulty: DifficultyLevel,
        roundVersion: number,
    ): Promise<void> {
        const round = buildSevenSecondMemoryRound();
        const frame = await loadSevenSecondMemoryFrame(round.resource);
        if (!this.isCurrentRound(roundVersion)) return;
        const game = createBrainGame({
            gameId: "G13",
            difficulty,
        }) as SevenSecondMemoryGame;
        game.loadRound(round);
        this.game = game;
        game.start();
        this.timeLimitMs = game.getPhaseLimitMs();
        const boardNode = this.ensureBoardNode();
        const maxImageHeight =
            SEVEN_SECOND_MEMORY_IMAGE_TOP_Y +
            (this.contentNode?.position.y ?? 0) -
            (this.footerTopY - BOARD_FOOTER_GAP);
        this.board = new SevenSecondMemoryBoard(
            boardNode,
            game,
            frame,
            {
                onPhaseChange: (phase, limitMs) => {
                    this.timeLimitMs = limitMs;
                    if (phase === "countdown") {
                        this.setTimerLabel("开始倒计时");
                    } else if (phase === "preview") {
                        this.setTimerLabel("看图剩余");
                    } else if (phase === "question" || phase === "feedback") {
                        this.setTimerLabel("本局剩余");
                    }
                },
            },
            maxImageHeight,
        );
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
    }

    private async startPetWhack(
        difficulty: DifficultyLevel,
        roundVersion: number,
    ): Promise<void> {
        const frames = await loadAnimalPortraitFrames();
        if (!this.isCurrentRound(roundVersion)) return;
        const game = createBrainGame({
            gameId: "G14",
            difficulty,
        }) as PetWhackGame;
        game.start();
        this.game = game;
        // 图集加载期间可能已打开设置或隐私弹窗，新实例需保持暂停直到弹窗关闭。
        const waitingSettings =
            this.settingsDialog !== null && this.settingsDialog.isOpen();
        const waitingPrivacy =
            this.privacyDialog !== null && this.privacyDialog.isOpen();
        if (waitingSettings || waitingPrivacy) game.pause();
        this.timeLimitMs = PET_WHACK_LIMITS[difficulty].timeLimitMs;
        this.timerWarnMs = PET_WHACK_WARN_MS;
        const boardNode = this.ensureBoardNode();
        this.board = new PetWhackBoard(boardNode, game, frames, {
            onSolved: () => this.finish(),
            onPenalty: () => this.flashTimerPenalty(),
        });
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("只拍温顺的小动物");
    }

    private startCodebreaker(difficulty: DifficultyLevel): void {
        const game = createBrainGame({
            gameId: "G15",
            difficulty,
        }) as CodebreakerGame;
        game.startNewRound();
        this.game = game;
        this.timeLimitMs = CODEBREAKER_LIMITS[difficulty].timeLimitMs;
        game.start();
        const boardNode = this.ensureBoardNode();
        this.board = new CodebreakerBoard(boardNode, game, {
            onSolved: () => this.finish(),
            onPenalty: () => {
                this.flashTimerPenalty();
                if (game.getRemainingMs() <= 0) this.finish();
            },
        });
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("根据提示推理出 4 位密码");
    }

    private startColorHunt(difficulty: DifficultyLevel): void {
        const game = createBrainGame({
            gameId: "G16",
            difficulty,
        }) as ColorHuntGame;
        game.startNewRound();
        this.game = game;
        this.timeLimitMs = COLOR_HUNT_LIMITS[difficulty].timeLimitMs;
        game.start();
        const boardNode = this.ensureBoardNode();
        this.board = new ColorHuntBoard(boardNode, game, {
            onSolved: () => this.finish(),
            onPenalty: () => {
                this.flashTimerPenalty();
                if (game.getRemainingMs() <= 0) this.finish();
            },
        });
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("找出颜色不一样的色块");
    }

    private startMaze(difficulty: DifficultyLevel): void {
        const game = createBrainGame({
            gameId: "G10",
            difficulty,
        }) as MazeGame;
        const limits = MAZE_LIMITS[difficulty];
        game.loadMaze(generateMaze(limits.size));
        this.game = game;
        this.timeLimitMs = limits.timeLimitMs;
        game.start();
        const boardNode = this.ensureBoardNode();
        this.board = new MazeBoard(boardNode, game, {
            onSolved: () => this.finish(),
        });
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus("按住左上角小老头，滑到右下角");
    }

    private async startFindDifference(
        difficulty: DifficultyLevel,
        roundVersion: number,
    ): Promise<void> {
        const built = buildFindDifferenceQuestion(
            difficulty,
            Math.random,
            this.lastFindDifferenceId,
        );
        // 首次进入会下载对应分包，先给出加载提示。
        this.setStatus("找不同题目加载中…");
        const frames = await loadFindDifferenceFrames(built.entry);
        if (!this.isCurrentRound(roundVersion)) return;
        this.lastFindDifferenceId = built.entry.id;
        const game = createBrainGame({
            gameId: "G11",
            difficulty,
        }) as FindDifferenceGame;
        game.loadQuestion(built.question);
        this.game = game;
        this.timeLimitMs = FIND_DIFFERENCE_LIMITS[difficulty].timeLimitMs;
        game.start();
        const boardNode = this.ensureBoardNode();
        this.board = new FindDifferenceBoard(
            boardNode,
            game,
            built.entry,
            built.swap,
            frames,
            {
                onSolved: () => this.finish(),
            },
        );
        this.fitBoardContent();
        this.renderTimer(this.timeLimitMs);
        this.setStatus(`找一找「${built.entry.name}」两幅图哪里不一样`);
    }

    private renderTimer(remainingMs: number): void {
        const safeMs = Math.max(0, remainingMs);
        const seconds = Math.ceil(safeMs / 1000);
        // 剩余时间进入警示区间时，秒数和进度条同时转为警示色。
        const urgent = isTimerUrgent(remainingMs, this.timerWarnMs);
        const urgentChanged = urgent !== this.lastUrgent;
        this.lastUrgent = urgent;
        if (seconds !== this.lastSecond && this.secondsLabel !== null) {
            this.lastSecond = seconds;
            this.secondsLabel.string = `${this.timerPrefix}${formatTimerSeconds(remainingMs)}`;
        }
        if (urgentChanged && this.secondsLabel !== null) {
            this.secondsLabel.color = urgent ? WARN_TEXT : INK;
        }
        const ratio = Math.max(0, Math.min(1, safeMs / this.timeLimitMs));
        if (
            !urgentChanged &&
            this.lastRatio >= 0 &&
            Math.abs(ratio - this.lastRatio) < 0.005
        )
            return;
        this.lastRatio = ratio;
        const fill = this.timerFill;
        if (fill === null) return;
        fill.clear();
        if (ratio <= 0) return;
        fill.fillColor = urgent ? WARN_TEXT : TIMER_FILL;
        fill.roundRect(-HALF_BAR, -8, Math.max(BAR_WIDTH * ratio, 16), 16, 8);
        fill.fill();
    }

    /** 误拍扣时：让剩余秒数短暂变红，给出与棋盘一致的即时反馈。 */
    private flashTimerPenalty(): void {
        const label = this.secondsLabel;
        if (label === null) return;
        label.color = WARN_TEXT;
        if (this.penaltyFlashTimer !== null)
            clearTimeout(this.penaltyFlashTimer);
        this.penaltyFlashTimer = setTimeout(() => {
            this.penaltyFlashTimer = null;
            if (this.secondsLabel === null || !this.node.isValid) return;
            this.secondsLabel.color = this.lastUrgent ? WARN_TEXT : INK;
        }, 600);
    }

    private finish(): void {
        if (this.ended || this.game === null) return;
        this.ended = true;
        const result = this.game.finish();
        if (result.success) {
            if (this.options?.trackProgress !== false) {
                this.manager.addSessionScore(result.score);
            }
            this.updateScoreLabel();
            if (this.options?.trackProgress !== false) {
                // 每完成一关立即把本局得分累加到周榜并提交；自由挑战选局不计入排行榜。
                this.rankSync.recordLevelWin(result.score);
                this.daily.markCleared(result.gameId);
            }
        }
        this.board?.dispose();
        this.board = null;
        this.setStatus(
            result.success ? "全部完成，你真棒！" : "时间到，还得多练",
        );
        if (result.success) {
            this.options?.audio?.playVictory();
        } else {
            this.options?.audio?.playFailure();
        }
        this.openResultDialog(result);
        this.options?.onFinish?.(result);
    }

    private openResultDialog(result?: GameResult, errorMessage?: string): void {
        this.closeResultDialog();
        const current = this.options?.gameId;
        const trackProgress = this.options?.trackProgress !== false;
        let next: DailyChallenge | null = null;
        if (trackProgress) {
            next = this.daily.nextChallenge();
        } else if (current !== undefined) {
            next = {
                gameId: pickNextGame(current, PLAYABLE_GAMES),
                difficulty: DifficultyManager.roll(),
            };
        }
        this.pendingNextGameId = next === null ? null : next.gameId;
        this.pendingNextDifficulty = next === null ? null : next.difficulty;
        this.resultDialog = new ResultDialog(this.node, {
            success: result?.success ?? false,
            result,
            totalScore: this.manager.getSessionScore(),
            errorMessage,
            nextGameName:
                this.pendingNextGameId === null ||
                this.pendingNextDifficulty === null
                    ? undefined
                    : `${GAME_NAMES[this.pendingNextGameId]} · 难度 ${this.pendingNextDifficulty}`,
            onHome: () => this.options?.onHome?.(),
            onRestart: () => this.restart(),
            onShare: () => this.share(),
            onOpenRanking: () => this.openRankingDialog(),
        });
        this.resultDialog.open();
    }

    private closeResultDialog(): void {
        this.resultDialog?.close();
        this.resultDialog = null;
    }

    private restart(): void {
        this.closeResultDialog();
        const options = this.options;
        if (options === null) return;
        const trackProgress = options.trackProgress !== false;
        if (
            this.pendingNextGameId !== null &&
            this.pendingNextDifficulty !== null
        ) {
            options.gameId = this.pendingNextGameId;
            options.difficulty = this.pendingNextDifficulty;
        } else if (trackProgress) {
            const next = this.daily.nextChallenge();
            options.gameId = next.gameId;
            options.difficulty = next.difficulty;
        } else {
            options.gameId = pickNextGame(options.gameId, PLAYABLE_GAMES);
            options.difficulty = DifficultyManager.roll();
        }
        this.pendingNextGameId = null;
        this.pendingNextDifficulty = null;
        this.rebuildUi();
        this.beginRound();
    }

    private rebuildUi(): void {
        this.board?.dispose();
        this.board = null;
        this.boardNode = null;
        this.game?.destroy();
        this.game = null;
        this.rootNode?.destroy();
        this.rootNode = null;
        this.pageNode = null;
        this.contentNode = null;
        this.timerFill = null;
        this.secondsLabel = null;
        this.timerLabelRef = null;
        this.statusLabel = null;
        this.scoreLabel = null;
        this.ended = false;
        this.lastRatio = -1;
        this.lastSecond = -1;
        this.buildUi();
    }

    private openRankingDialog(): void {
        if (this.rankDialog !== null && this.rankDialog.isOpen()) return;
        // 结算预览与好友排行榜共用同一张共享画布，打开榜单前先释放预览视图。
        this.resultDialog?.suspendRankPreview();
        this.rankDialog = new RankDialog(this.node, {
            onClosed: () => {
                this.rankDialog = null;
                this.resultDialog?.resumeRankPreview();
            },
        });
        this.rankDialog.open();
    }

    private share(): void {
        shareGame("都来动动脑，开心快乐每一天！", (message) =>
            showToast(this.node, message),
        );
    }

    private openSettings(): void {
        if (this.settingsDialog !== null && this.settingsDialog.isOpen())
            return;
        if (!this.ended) this.game?.pause();
        const dialog = new GameSettingsDialog(this.node, new SettingsStore(), {
            onVolumeChanged: () => {
                // 拖动滑块期间即时同步音量，无需等待关闭对话框。
                this.options?.audio?.syncVolumes();
            },
            onHome: () => {
                this.settingsDialog = null;
                if (this.options?.trackProgress !== false) {
                    this.manager.commitSessionScore();
                }
                if (this.options?.onHome !== undefined) {
                    this.options.onHome();
                } else {
                    dialog.close();
                }
            },
            onClosed: () => {
                this.settingsDialog = null;
                this.options?.audio?.syncVolumes();
                if (!this.ended) this.game?.resume();
            },
        });
        this.settingsDialog = dialog;
        this.settingsDialog.open();
    }

    private setStatus(text: string): void {
        if (this.statusLabel !== null) this.statusLabel.string = text;
    }

    private setTimerLabel(text: string): void {
        if (this.timerLabelRef !== null) this.timerLabelRef.string = text;
    }

    private updateScoreLabel(): void {
        if (this.scoreLabel !== null) {
            this.scoreLabel.string = `${this.manager.getSessionScore()} 分`;
        }
    }
}
