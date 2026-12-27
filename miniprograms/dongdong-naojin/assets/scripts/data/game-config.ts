export type DifficultyLevel = 1 | 2 | 3 | 4 | 5;

export type GameId =
    | "G01"
    | "G02"
    | "G03"
    | "G04"
    | "G05"
    | "G06"
    | "G07"
    | "G08"
    | "G09"
    | "G10"
    | "G11"
    | "G12"
    | "G13"
    | "G14"
    | "G15"
    | "G16";

export type TimeRule = "timed" | "reaction" | "precision";

export interface GameConfig {
    gameId: GameId;
    difficulty: DifficultyLevel;
}

export interface GameResult {
    gameId: GameId;
    difficulty: DifficultyLevel;
    success: boolean;
    score: number;
    duration: number;
    correctCount: number;
    totalCount: number;
    errorCount: number;
}

export interface IBrainGame {
    init(config: GameConfig): void;
    start(): void;
    pause(): void;
    resume(): void;
    finish(): GameResult;
    getScore(): number;
    destroy(): void;
}

export const DIFFICULTY_MULTIPLIERS: Record<DifficultyLevel, number> = {
    1: 1.0,
    2: 1.1,
    3: 1.2,
    4: 1.3,
    5: 1.5,
};

export const REACTION_BASELINE_MS: Record<DifficultyLevel, number> = {
    1: 1200,
    2: 1000,
    3: 850,
    4: 750,
    5: 600,
};

export const BASE_COMPLETION_SCORE = 40;
export const ACCURACY_SCORE = 30;
export const TIME_SCORE = 20;
export const STABILITY_SCORE = 10;

export const GAME_IDS: readonly GameId[] = [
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

export const GAME_NAMES: Record<GameId, string> = {
    G01: "记忆翻牌",
    G02: "序列回溯",
    G03: "舒尔特方格",
    G04: "色彩干扰",
    G05: "极限反应",
    G06: "数字推理",
    G07: "心算闪电",
    G08: "色觉辨识",
    G09: "词语速记",
    G10: "迷宫寻路",
    G11: "找不同",
    G12: "方向反转",
    G13: "七秒回忆",
    G14: "打宠物",
    G15: "无限破译",
    G16: "选出不同色块",
};

export const GAME_TIME_RULES: Record<GameId, TimeRule> = {
    G01: "timed",
    G02: "precision",
    G03: "timed",
    G04: "precision",
    G05: "reaction",
    G06: "precision",
    G07: "timed",
    G08: "timed",
    G09: "precision",
    G10: "timed",
    G11: "timed",
    G12: "precision",
    G13: "precision",
    G14: "timed",
    G15: "timed",
    G16: "timed",
};
