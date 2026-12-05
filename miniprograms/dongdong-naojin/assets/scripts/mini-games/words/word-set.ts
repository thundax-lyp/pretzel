import type { DifficultyLevel } from "../../data/game-config.ts";

export interface WordLimits {
    words: number;
    options: number;
    memorizeMs: number;
}

export const WORD_LIMITS: Record<DifficultyLevel, WordLimits> = {
    1: { words: 3, options: 6, memorizeMs: 8000 },
    2: { words: 3, options: 6, memorizeMs: 6000 },
    3: { words: 4, options: 8, memorizeMs: 6000 },
    4: { words: 5, options: 9, memorizeMs: 6000 },
    5: { words: 5, options: 9, memorizeMs: 5000 },
};

export const WORD_RECALL_BUDGET_MS = 30000;

export const WORD_POOL: readonly string[] = [
    "苹果",
    "雨伞",
    "老花镜",
    "公园",
    "公交",
    "香蕉",
    "毛衣",
    "医院",
    "电视",
    "桌子",
    "钥匙",
    "牛奶",
    "火车",
    "书包",
    "邮局",
    "篮球",
    "西瓜",
    "台灯",
    "袜子",
    "铅笔",
    "窗帘",
    "鸡蛋",
    "沙发",
    "手套",
    "地图",
    "杯子",
    "空调",
    "面条",
    "报纸",
    "花园",
    "银行",
    "帽子",
    "蜡烛",
    "相机",
    "毛巾",
    "火锅",
    "高兴",
    "美丽",
    "立刻",
    "安静",
    "温暖",
    "调皮",
    "明白",
    "仔细",
];

export const SYNONYM_PAIRS: readonly [string, string][] = [
    ["高兴", "开心"],
    ["美丽", "漂亮"],
    ["立刻", "马上"],
    ["安静", "宁静"],
    ["温暖", "暖和"],
    ["调皮", "顽皮"],
    ["明白", "清楚"],
    ["仔细", "认真"],
];

export interface WordSet {
    words: string[];
    options: string[];
}

export function buildWordSet(
    difficulty: DifficultyLevel,
    random: () => number = Math.random,
): WordSet {
    const limits = WORD_LIMITS[difficulty];
    const start = Math.floor(random() * WORD_POOL.length);
    const words: string[] = [];
    for (let offset = 0; words.length < limits.words; offset += 1) {
        const word = WORD_POOL[(start + offset) % WORD_POOL.length];
        if (!words.includes(word)) words.push(word);
    }

    const distractors: string[] = [];
    if (difficulty === 5) {
        for (const [left, right] of SYNONYM_PAIRS) {
            if (words.includes(left) && !words.includes(right)) {
                distractors.push(right);
                break;
            }
            if (words.includes(right) && !words.includes(left)) {
                distractors.push(left);
                break;
            }
        }
    }

    const gaps = limits.options - limits.words;
    for (
        let offset = limits.words;
        distractors.length < gaps;
        offset += 1
    ) {
        const word = WORD_POOL[(start + offset) % WORD_POOL.length];
        if (!words.includes(word) && !distractors.includes(word)) {
            distractors.push(word);
        }
    }

    const options = [...words, ...distractors];
    for (let index = options.length - 1; index > 0; index -= 1) {
        const target = Math.floor(random() * (index + 1));
        const swap = options[index];
        options[index] = options[target];
        options[target] = swap;
    }
    return { words, options };
}
