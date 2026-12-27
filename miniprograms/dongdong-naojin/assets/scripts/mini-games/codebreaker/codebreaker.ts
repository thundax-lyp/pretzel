/**
 * G15 无限破译挑战 —— 纯逻辑层。
 *
 * 玩法为「猜数字密码」推理题：系统生成 4 位数字密码（每位 0～9，允许重复）
 * 和 4 条提示（每条提示是一次猜测的 4 位数字及其命中反馈），且这 4 条提示
 * 能唯一确定密码。玩家根据提示推理出密码并输入提交。
 * 本模块不含任何 Cocos / 平台依赖，便于离线测试。
 */

/** 密码位数（所有难度均为 4 位）。 */
export const CODEBREAKER_CODE_LENGTH = 4;
/** 题目提示条数（与题目区 4 行一致）。 */
export const CODEBREAKER_CLUE_COUNT = 4;

/** 单次反馈：exact = 数字与位置都对的位数；misplaced = 数字对但位置不对的位数。 */
export interface GuessFeedback {
    exact: number;
    misplaced: number;
}

/** 一条题目提示：一次猜测及其命中反馈。 */
export interface PuzzleClue extends GuessFeedback {
    guess: number[];
}

/** 一道破译题：密码 + 4 条提示。 */
export interface CodebreakerPuzzle {
    code: number[];
    clues: PuzzleClue[];
}

/**
 * 生成 length 位随机数字密码（每位 0～9，允许重复）。
 * 使用注入的随机源以便测试复现。
 */
export function generateCode(
    length: number,
    random: () => number = Math.random,
): number[] {
    const safeLength = Math.max(1, Math.floor(length));
    const code: number[] = [];
    for (let index = 0; index < safeLength; index += 1) {
        code.push(Math.floor(random() * 10) % 10);
    }
    return code;
}

/**
 * 计算一次猜测相对密码的命中反馈。
 * exact：同一位置数字完全相同的位数；
 * misplaced：密码中存在、但位置不对的数字位数（按多重集合配对，重复数字不重复计数）。
 */
export function evaluateGuess(guess: number[], code: number[]): GuessFeedback {
    const length = Math.min(guess.length, code.length);
    const codeCounts = new Array<number>(10).fill(0);
    const guessCounts = new Array<number>(10).fill(0);
    let exact = 0;
    for (let index = 0; index < length; index += 1) {
        const g = guess[index];
        const c = code[index];
        if (g === c) {
            exact += 1;
        } else {
            codeCounts[c] += 1;
            guessCounts[g] += 1;
        }
    }
    let misplaced = 0;
    for (let digit = 0; digit < 10; digit += 1) {
        misplaced += Math.min(codeCounts[digit], guessCounts[digit]);
    }
    return { exact, misplaced };
}

/** 判断一次猜测是否完全破译（每位都对）。 */
export function isGuessSolved(guess: number[], code: number[]): boolean {
    if (guess.length !== code.length) return false;
    return evaluateGuess(guess, code).exact === code.length;
}

const CHINESE_COUNT = [
    "零",
    "一",
    "两",
    "三",
    "四",
    "五",
    "六",
    "七",
    "八",
    "九",
];

function countWord(count: number): string {
    return CHINESE_COUNT[count] ?? `${count}`;
}

/** 是否有任意数字命中（题目区提示行右侧是否显示绿色圆圈）。 */
export function hasAnyHit(feedback: GuessFeedback): boolean {
    return feedback.exact + feedback.misplaced > 0;
}

/**
 * 按设计稿把命中结果转成中文反馈句：
 * - 一个数字都不对：「四个数字都不对」
 * - 只有位置对：「E个数字正确，位置也对」
 * - 只有数字对但位置不对：M=1 →「1个数字正确，位置不对」；M≥2 →「M个数字正确，位置都错」
 * - 两者都有：两句用「，」连接
 */
export function feedbackMessage(
    feedback: GuessFeedback,
    codeLength: number,
): string {
    if (feedback.exact === 0 && feedback.misplaced === 0) {
        return `${countWord(codeLength)}个数字都不对`;
    }
    const parts: string[] = [];
    if (feedback.exact > 0) {
        parts.push(`${feedback.exact}个数字正确，位置也对`);
    }
    if (feedback.misplaced > 0) {
        const position = feedback.misplaced === 1 ? "位置不对" : "位置都错";
        parts.push(`${feedback.misplaced}个数字正确，${position}`);
    }
    return parts.join("，");
}

// ── 题目生成（保证 4 条提示唯一确定密码）────────────────────────────

const CODE_SPACE = 10 ** CODEBREAKER_CODE_LENGTH;
const MAX_GENERATE_ATTEMPTS = 200;
/** 各步挑选提示猜测时尝试的随机候选数（越靠后越关键，尝试越多）。 */
const GUESS_TRIALS_BY_STEP = [20, 100, 300, 800];
/** 单条提示的「位置也对」位数上限，避免提示直接暴露过多位。 */
const MAX_CLUE_EXACT = 2;

const scratchCode = new Array<number>(10).fill(0);
const scratchGuess = new Array<number>(10).fill(0);

/** 把数字编码（0..9999）拆成 4 位数字数组。 */
function decodeCode(value: number): number[] {
    return [
        Math.floor(value / 1000) % 10,
        Math.floor(value / 100) % 10,
        Math.floor(value / 10) % 10,
        value % 10,
    ];
}

/** 把 4 位数字数组编码为 0..9999。 */
function encodeDigits(digits: number[]): number {
    return ((digits[0] * 10 + digits[1]) * 10 + digits[2]) * 10 + digits[3];
}

/** 与 evaluateGuess 等价的快速计算（无分配），返回 exact * 10 + misplaced。 */
function fastFeedbackNum(guess: number[], codeNum: number): number {
    const d3 = codeNum % 10;
    const d2 = Math.floor(codeNum / 10) % 10;
    const d1 = Math.floor(codeNum / 100) % 10;
    const d0 = Math.floor(codeNum / 1000) % 10;
    let exact = 0;
    if (guess[0] === d0) exact += 1;
    else {
        scratchCode[d0] += 1;
        scratchGuess[guess[0]] += 1;
    }
    if (guess[1] === d1) exact += 1;
    else {
        scratchCode[d1] += 1;
        scratchGuess[guess[1]] += 1;
    }
    if (guess[2] === d2) exact += 1;
    else {
        scratchCode[d2] += 1;
        scratchGuess[guess[2]] += 1;
    }
    if (guess[3] === d3) exact += 1;
    else {
        scratchCode[d3] += 1;
        scratchGuess[guess[3]] += 1;
    }
    let misplaced = 0;
    for (let digit = 0; digit < 10; digit += 1) {
        misplaced += Math.min(scratchCode[digit], scratchGuess[digit]);
        scratchCode[digit] = 0;
        scratchGuess[digit] = 0;
    }
    return exact * 10 + misplaced;
}

/** 随机生成 4 位互不相同的数字猜测（与设计稿提示一致）。 */
function randomDistinctGuess(random: () => number): number[] {
    const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const guess: number[] = [];
    for (let index = 0; index < CODEBREAKER_CODE_LENGTH; index += 1) {
        const pick = Math.min(
            pool.length - 1,
            Math.floor(random() * pool.length),
        );
        guess.push(pool[pick]);
        pool.splice(pick, 1);
    }
    return guess;
}

/**
 * 选择下一条提示的猜测：在若干随机候选中挑选「命中反馈后剩余候选最少」的一个
 * （即最能缩小候选范围、隔离出密码的猜测）。
 */
function chooseClueGuess(
    candidates: number[],
    used: Set<number>,
    codeNum: number,
    random: () => number,
    trials: number,
): number[] | null {
    let best: number[] | null = null;
    let bestRemaining = Number.MAX_SAFE_INTEGER;
    for (let trial = 0; trial < trials; trial += 1) {
        const guess = randomDistinctGuess(random);
        const encoded = encodeDigits(guess);
        if (encoded === codeNum || used.has(encoded)) continue;
        const target = fastFeedbackNum(guess, codeNum);
        if (Math.floor(target / 10) > MAX_CLUE_EXACT) continue;
        let remaining = 0;
        for (const candidate of candidates) {
            if (fastFeedbackNum(guess, candidate) === target) remaining += 1;
        }
        if (remaining < bestRemaining) {
            best = guess;
            bestRemaining = remaining;
            if (remaining === 1 || candidates.length === 0) break;
        }
    }
    return best;
}

/**
 * 生成一道破译题：随机 4 位密码 + 4 条提示（提示中的猜测均为 4 位互不相同数字），
 * 且 4 条提示能唯一确定密码。
 */
export function generatePuzzle(
    random: () => number = Math.random,
): CodebreakerPuzzle {
    let fallback: CodebreakerPuzzle | null = null;
    for (let attempt = 0; attempt < MAX_GENERATE_ATTEMPTS; attempt += 1) {
        const codeNum = Math.min(
            CODE_SPACE - 1,
            Math.floor(random() * CODE_SPACE),
        );
        const code = decodeCode(codeNum);
        let candidates: number[] = [];
        for (let value = 0; value < CODE_SPACE; value += 1) {
            candidates.push(value);
        }
        const clues: PuzzleClue[] = [];
        const used = new Set<number>();
        let determined = false;
        for (let step = 0; step < CODEBREAKER_CLUE_COUNT; step += 1) {
            const trials =
                GUESS_TRIALS_BY_STEP[step] ??
                GUESS_TRIALS_BY_STEP[GUESS_TRIALS_BY_STEP.length - 1];
            const guess = chooseClueGuess(
                candidates,
                used,
                codeNum,
                random,
                trials,
            );
            if (guess === null) break;
            used.add(encodeDigits(guess));
            const feedback = fastFeedbackNum(guess, codeNum);
            clues.push({
                guess,
                exact: Math.floor(feedback / 10),
                misplaced: feedback % 10,
            });
            const next: number[] = [];
            for (const candidate of candidates) {
                if (fastFeedbackNum(guess, candidate) === feedback) {
                    next.push(candidate);
                }
            }
            candidates = next;
            if (candidates.length === 1) {
                determined = true;
                break;
            }
        }
        if (!determined || candidates[0] !== codeNum) {
            // 理论兜底：记录首个完整题目，极端情况下避免返回空题目。
            if (fallback === null && clues.length === CODEBREAKER_CLUE_COUNT) {
                fallback = { code, clues };
            }
            continue;
        }
        // 提前唯一确定时补足到 4 条提示（保持题目区 4 行）。
        while (clues.length < CODEBREAKER_CLUE_COUNT) {
            const guess = chooseClueGuess([], used, codeNum, random, 50);
            if (guess === null) break;
            used.add(encodeDigits(guess));
            const feedback = fastFeedbackNum(guess, codeNum);
            clues.push({
                guess,
                exact: Math.floor(feedback / 10),
                misplaced: feedback % 10,
            });
        }
        if (clues.length === CODEBREAKER_CLUE_COUNT) {
            return { code, clues };
        }
    }
    if (fallback !== null) return fallback;
    // 最终兜底：设计稿示例题（密码 5445，4 条提示唯一确定）。
    return {
        code: [5, 4, 4, 5],
        clues: [
            { guess: [8, 0, 5, 4], exact: 0, misplaced: 2 },
            { guess: [3, 0, 1, 8], exact: 0, misplaced: 0 },
            { guess: [2, 5, 7, 6], exact: 0, misplaced: 1 },
            { guess: [5, 9, 0, 3], exact: 1, misplaced: 0 },
        ],
    };
}

/** 判断一组提示是否唯一确定密码（用于校验题目生成结果）。 */
export function isPuzzleUnique(puzzle: CodebreakerPuzzle): boolean {
    let matches = 0;
    for (let value = 0; value < CODE_SPACE; value += 1) {
        const digits = decodeCode(value);
        let ok = true;
        for (const clue of puzzle.clues) {
            const feedback = evaluateGuess(clue.guess, digits);
            if (
                feedback.exact !== clue.exact ||
                feedback.misplaced !== clue.misplaced
            ) {
                ok = false;
                break;
            }
        }
        if (ok) {
            matches += 1;
            if (matches > 1) return false;
        }
    }
    return matches === 1;
}
