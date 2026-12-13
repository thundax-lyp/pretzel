import {
    Color,
    Component,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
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
import { SevenSecondMemoryBoard } from "./seven-second-memory-board.ts";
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
    DIVIDER,
    INK,
    ORANGE,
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

interface PageFooterLine {
    text: string;
    size: number;
    color: Color;
    y: number;
}

interface PageLayout {
    frame: boolean;
    statusPanel: boolean;
    showDivider: boolean;
    timerLabel: string;
    timerPrefix: string;
    footerLines: PageFooterLine[];
}

const PAGE_LAYOUTS: Partial<Record<GameId, PageLayout>> = {
    G01: {
        frame: true,
        statusPanel: true,
        showDivider: true,
        timerLabel: "剩余时间",
        timerPrefix: "",
        footerLines: [
            {
                text: "训练过程中不展示任何广告",
                size: 24,
                color: SAFE_TEXT,
                y: -625,
            },
        ],
    },
    G02: {
        frame: false,
        statusPanel: false,
        showDivider: true,
        timerLabel: "剩余时间",
        timerPrefix: "",
        footerLines: [
            {
                text: "按提示顺序点击方格，点错一次本局即结束",
                size: 28,
                color: TEXT_MUTED,
                y: -625,
            },
        ],
    },
    G03: {
        frame: false,
        statusPanel: false,
        showDivider: true,
        timerLabel: "剩余时间",
        timerPrefix: "",
        footerLines: [
            {
                text: "按 1 → 2 → 3 的顺序从小到大点击",
                size: 28,
                color: TEXT_MUTED,
                y: -493,
            },
            {
                text: "点错不判负，只罚 1 秒，别着急",
                size: 26,
                color: new Color().fromHEX("#B9A78F"),
                y: -537,
            },
        ],
    },
    G04: {
        frame: false,
        statusPanel: false,
        showDivider: false,
        timerLabel: "本题剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "连续答对全部题目即可过关，看清「字的颜色」再作答",
                size: 28,
                color: TEXT_MUTED,
                y: -607,
            },
            {
                text: "每题限时，超时本局结束",
                size: 26,
                color: new Color().fromHEX("#A89680"),
                y: -645,
            },
        ],
    },
    G05: {
        frame: false,
        statusPanel: false,
        showDivider: false,
        timerLabel: "第 1 轮 / 共 3 轮",
        timerPrefix: "剩余 ",
        footerLines: [
            {
                text: "红灯时耐心等待，变绿后立即点击",
                size: 28,
                color: TEXT_MUTED,
                y: -485,
            },
            {
                text: "3 轮取平均 · 提前点击仅重测本轮，不计失败",
                size: 26,
                color: new Color().fromHEX("#A89680"),
                y: -529,
            },
        ],
    },
    G06: {
        frame: false,
        statusPanel: false,
        showDivider: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "先找出数字之间的规律，再点下面的答案",
                size: 28,
                color: TEXT_MUTED,
                y: -509,
            },
            {
                text: "点中选项即判定 · 限时按难度从 35 秒递减到 10 秒",
                size: 26,
                color: new Color().fromHEX("#A89680"),
                y: -553,
            },
        ],
    },
    G07: {
        frame: false,
        statusPanel: false,
        showDivider: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "算好了就点下面的答案，答对自动出下一题",
                size: 28,
                color: TEXT_MUTED,
                y: -483,
            },
            {
                text: "答错扣 2 秒 · 限时按难度从 120 秒递减到 70 秒",
                size: 26,
                color: new Color().fromHEX("#A89680"),
                y: -527,
            },
        ],
    },
    G08: {
        frame: false,
        statusPanel: false,
        showDivider: false,
        timerLabel: "本题剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "图中藏着 1 个数字，看清楚了就点下面的答案",
                size: 27,
                color: TEXT_MUTED,
                y: -640,
            },
        ],
    },
    G09: {
        frame: false,
        statusPanel: false,
        showDivider: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "漏选或选错都算错，全部选对才过关",
                size: 26,
                color: new Color().fromHEX("#A89680"),
                y: -585,
            },
        ],
    },
    G10: {
        frame: false,
        statusPanel: false,
        showDivider: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "拐角会自动吸住，手抖也画不出墙",
                size: 28,
                color: new Color().fromHEX("#7A6A57"),
                y: -479,
            },
            {
                text: "手指一直按着别松开，走到小房子就过关",
                size: 25,
                color: new Color().fromHEX("#A89680"),
                y: -525,
            },
        ],
    },
    G11: {
        frame: false,
        statusPanel: false,
        showDivider: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "点任意一幅图上不一样的地方，找对会用红圈标出来",
                size: 26,
                color: new Color().fromHEX("#A89680"),
                y: -636,
            },
        ],
    },
    G12: {
        frame: false,
        statusPanel: false,
        showDivider: false,
        timerLabel: "本题剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "看清箭头和指令，转完后点下面的方向",
                size: 26,
                color: new Color().fromHEX("#A89680"),
                y: -545,
            },
        ],
    },
    G13: {
        frame: false,
        statusPanel: false,
        showDivider: false,
        timerLabel: "开始倒计时",
        timerPrefix: "",
        footerLines: [
            {
                text: "看图只有 10 秒，答错会继续下一题",
                size: 26,
                color: TEXT_MUTED,
                y: -565,
            },
            {
                text: "5 题共用本局倒计时，全部答对即可过关",
                size: 26,
                color: new Color().fromHEX("#A89680"),
                y: -609,
            },
        ],
    },
    G14: {
        frame: false,
        statusPanel: false,
        showDivider: false,
        timerLabel: "本局剩余",
        timerPrefix: "",
        footerLines: [
            {
                text: "拍中 10 只温顺的小动物就过关",
                size: 28,
                color: TEXT_MUTED,
                y: -600,
            },
            {
                text: "拍错会咬人的动物扣 5 秒 · 点空洞不扣时间",
                size: 26,
                color: new Color().fromHEX("#A89680"),
                y: -644,
            },
        ],
    },
};

const DEFAULT_LAYOUT: PageLayout = {
    frame: true,
    statusPanel: true,
    showDivider: true,
    timerLabel: "剩余时间",
    timerPrefix: "",
    footerLines: [
        {
            text: "训练过程中不展示任何广告",
            size: 24,
            color: SAFE_TEXT,
            y: -625,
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

    open(options: GamePageOptions): void {
        this.options = options;
        this.lastFindDifferenceId = null;
        this.manager.restoreSessionScore();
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
        this.manager.commitSessionScore();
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
        page.setScale(pageScale, pageScale, 1);
    }

    private buildUi(): void {
        const options = this.options;
        if (options === null) return;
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
            page,
            "settings-button",
            172,
            96,
            -245,
            507,
            {
                radius: 48,
                fill: WHITE,
                stroke: ROW_BORDER,
                strokeWidth: 2,
                onPress: () => this.openSettings(),
            },
        );
        const gear = addGraphics(settings, 40, 40, -40, 0);
        drawGearIcon(gear, 40, INK);
        addLabel(settings, "设置", 34, INK, 22, 0);

        addLabel(page, GAME_NAMES[options.gameId], 48, INK, 0, 505, {
            bold: true,
        });
        addLabel(page, "本轮累计", 24, TEXT_MUTED, 231, 535, {
            width: 200,
            align: HorizontalTextAlignment.RIGHT,
        });
        this.scoreLabel = addLabel(page, "0 分", 52, ORANGE, 221, 480, {
            width: 220,
            bold: true,
            align: HorizontalTextAlignment.RIGHT,
        });

        if (layout.showDivider) {
            const divider = addGraphics(page, BAR_WIDTH, 2, 0, 419);
            divider.fillColor = DIVIDER;
            divider.rect(-HALF_BAR, -1, BAR_WIDTH, 2);
            divider.fill();
        }

        this.timerLabelRef = addLabel(
            page,
            layout.timerLabel,
            26,
            TEXT_MUTED,
            -231,
            378,
            {
                width: 200,
            },
        );
        this.timerPrefix = layout.timerPrefix;
        this.secondsLabel = addLabel(page, "0 秒", 36, INK, 251, 378, {
            width: 160,
            bold: true,
        });

        const track = addGraphics(page, BAR_WIDTH, 16, 0, 345);
        track.fillColor = ROW_BORDER;
        track.roundRect(-HALF_BAR, -8, BAR_WIDTH, 16, 8);
        track.fill();
        this.timerFill = addGraphics(page, BAR_WIDTH, 16, 0, 345);

        if (layout.frame) {
            const content = addGraphics(page, BAR_WIDTH, 688, 0, -33);
            content.fillColor = WHITE;
            content.strokeColor = AREA_BORDER;
            content.lineWidth = 3;
            content.roundRect(-HALF_BAR, -344, BAR_WIDTH, 688, 28);
            content.fill();
            content.stroke();
            this.contentNode = content.node;
        } else {
            this.contentNode = addNode(page, "content", 0, 0, 0, 0);
        }

        if (layout.statusPanel) {
            const panel = addGraphics(page, BAR_WIDTH, 132, 0, -511);
            panel.fillColor = new Color().fromHEX("#FFFDFA");
            panel.strokeColor = AREA_BORDER;
            panel.lineWidth = 3;
            panel.roundRect(-HALF_BAR, -66, BAR_WIDTH, 132, 66);
            panel.fill();
            panel.stroke();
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

        layout.footerLines.forEach((line) => {
            addLabel(page, line.text, line.size, line.color, 0, line.y, {
                width: 660,
            });
        });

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
        });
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
        this.board = new SevenSecondMemoryBoard(boardNode, game, frame, {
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
        });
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
        this.renderTimer(this.timeLimitMs);
        this.setStatus("只拍温顺的小动物");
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
            this.manager.addSessionScore(result.score);
            this.updateScoreLabel();
            if (this.options?.trackProgress !== false) {
                // 每完成一关立即把本局得分累加到周榜并提交；调试选局不计入排行榜。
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
        shareGame("都来动动脑，潇洒活到老！", (message) =>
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
                this.manager.commitSessionScore();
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
