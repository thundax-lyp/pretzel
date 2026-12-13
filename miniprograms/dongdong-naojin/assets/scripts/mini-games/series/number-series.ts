import type { DifficultyLevel } from "../../data/game-config.ts";

export type SeriesKind =
    | "arithmetic"
    | "second-order"
    | "geometric"
    | "square"
    | "interleaved"
    | "fibonacci"
    | "multiply-add";

export interface NumberSeries {
    terms: number[];
    answer: number;
    options: number[];
    kind: SeriesKind;
}

// 题目共 5 项：界面展示前 4 项，问号格对应第 5 项（与需求示例「2、4、6、8、( ? )」一致）。
export const SERIES_TERM_COUNT = 5;
export const SERIES_VISIBLE_TERM_COUNT = SERIES_TERM_COUNT - 1;

// 题目生成失败（项重复、答案撞上已展示项）时的重试次数；等差兜底一定合法。
const BUILD_ATTEMPTS = 20;

function randomInt(random: () => number, min: number, max: number): number {
    return min + Math.floor(random() * (max - min + 1));
}

/**
 * 等差：L1 用 2～9 的公差并混入递减列，L5 换成 7～15 的大数快速列。
 * 递减列保证末项不为负。
 */
function arithmetic(
    difficulty: DifficultyLevel,
    random: () => number,
): number[] {
    if (difficulty >= 5) {
        const step = randomInt(random, 7, 15);
        const start = randomInt(random, 20, 60);
        return Array.from(
            { length: SERIES_TERM_COUNT },
            (_, index) => start + step * index,
        );
    }
    const step = randomInt(random, 2, 9);
    const descending = random() < 0.4;
    const start = descending
        ? 4 * step + randomInt(random, 3, 11)
        : randomInt(random, 5, 40);
    const delta = descending ? -step : step;
    return Array.from(
        { length: SERIES_TERM_COUNT },
        (_, index) => start + delta * index,
    );
}

/** 等比：L2 起项 2～5，L5 起项 5～12，公比只取 2 或 3。 */
function geometric(
    difficulty: DifficultyLevel,
    random: () => number,
): number[] {
    const large = difficulty >= 5;
    const start = randomInt(random, large ? 5 : 2, large ? 12 : 5);
    const ratio = randomInt(random, 2, 3);
    return Array.from(
        { length: SERIES_TERM_COUNT },
        (_, index) => start * ratio ** index,
    );
}

/** 二级等差：一阶差每次增加 1～3，训练二阶差敏感度。 */
function secondOrder(random: () => number): number[] {
    const start = randomInt(random, 1, 10);
    const diff = randomInt(random, 2, 6);
    const increment = randomInt(random, 1, 3);
    const terms: number[] = [start];
    let current = start;
    for (let index = 1; index < SERIES_TERM_COUNT; index += 1) {
        current += diff + increment * (index - 1);
        terms.push(current);
    }
    return terms;
}

/** 平方列：(n + offset)² + shift，训练幂数敏感度。 */
function square(random: () => number): number[] {
    const offset = randomInt(random, 1, 3);
    const shift = randomInt(random, 0, 4);
    return Array.from(
        { length: SERIES_TERM_COUNT },
        (_, index) => (index + offset) ** 2 + shift,
    );
}

/** 隔项：奇数位与偶数位各自成等差，训练并行规律识别。 */
function interleaved(random: () => number): number[] {
    const stepA = randomInt(random, 3, 6);
    const stepB = randomInt(random, 3, 6);
    const startA = randomInt(random, 2, 10);
    const startB = randomInt(random, 2, 10);
    const terms: number[] = [];
    for (let index = 0; index < SERIES_TERM_COUNT; index += 1) {
        const round = Math.floor(index / 2);
        terms.push(
            index % 2 === 0 ? startA + stepA * round : startB + stepB * round,
        );
    }
    return terms;
}

/** 前两项和：项数固定为 5，用递推关系训练“看两项推下一项”。 */
function fibonacci(random: () => number): number[] {
    const first = randomInt(random, 2, 7);
    const second = randomInt(random, 3, 8);
    const terms: number[] = [first, second];
    while (terms.length < SERIES_TERM_COUNT) {
        terms.push(terms[terms.length - 1] + terms[terms.length - 2]);
    }
    return terms;
}

/** 倍加递推：a(n) = a(n-1) × 2 + k，k 为 -2～3 的非零常数。 */
function multiplyAdd(random: () => number): number[] {
    const start = randomInt(random, 2, 6);
    const addends = [-2, -1, 1, 2, 3];
    const addend = addends[randomInt(random, 0, addends.length - 1)];
    const terms: number[] = [start];
    while (terms.length < SERIES_TERM_COUNT) {
        terms.push(terms[terms.length - 1] * 2 + addend);
    }
    return terms;
}

/**
 * 五级难度梯度：
 * L1 等差 → L2 二级等差/等比 → L3 平方列/隔项 → L4 前两项和/倍加递推
 * → L5 大数等差/等比（规律一眼可辨，但要在 10 秒内完成两三位数心算）。
 */
function pickKind(
    difficulty: DifficultyLevel,
    random: () => number,
): SeriesKind {
    switch (difficulty) {
        case 1:
            return "arithmetic";
        case 2:
            return random() < 0.5 ? "second-order" : "geometric";
        case 3:
            return random() < 0.5 ? "square" : "interleaved";
        case 4:
            return random() < 0.5 ? "fibonacci" : "multiply-add";
        default:
            return random() < 0.5 ? "arithmetic" : "geometric";
    }
}

function buildTerms(
    kind: SeriesKind,
    difficulty: DifficultyLevel,
    random: () => number,
): number[] {
    switch (kind) {
        case "geometric":
            return geometric(difficulty, random);
        case "second-order":
            return secondOrder(random);
        case "square":
            return square(random);
        case "interleaved":
            return interleaved(random);
        case "fibonacci":
            return fibonacci(random);
        case "multiply-add":
            return multiplyAdd(random);
        default:
            return arithmetic(difficulty, random);
    }
}

// 可见项按常见规则再外推一步能得到的值：这类值一旦成为干扰项，就变成另一个说得通的答案。
function competingValues(visible: readonly number[]): number[] {
    const values: number[] = [];
    const last = visible[visible.length - 1];
    const prev = visible[visible.length - 2];
    const prevPrev = visible[visible.length - 3];
    if (last === undefined || prev === undefined) return values;
    values.push(last + (last - prev));
    values.push(last * 2);
    values.push(last + prev);
    if (prev > 0 && last % prev === 0) values.push(last * (last / prev));
    if (prevPrev !== undefined) {
        const diff = last - prev;
        values.push(last + diff + (diff - (prev - prevPrev)));
    }
    return values;
}

export function buildSeriesOptions(
    answer: number,
    random: () => number,
    visible: readonly number[] = [],
): number[] {
    // 干扰项排除题面已展示的数字，以及用其他常见规则外推出来的值，保证答案唯一。
    const blocked = new Set<number>(visible);
    for (const value of competingValues(visible)) {
        if (value !== answer) blocked.add(value);
    }
    const options = new Set<number>([answer]);
    const deltas = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6];
    for (const delta of deltas) {
        if (options.size >= 4) break;
        const candidate = answer + delta;
        if (candidate >= 0 && !blocked.has(candidate)) options.add(candidate);
    }
    let fallback = answer + 7;
    while (options.size < 4) {
        if (!blocked.has(fallback)) options.add(fallback);
        fallback += 1;
    }
    const shuffled = Array.from(options);
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const target = Math.floor(random() * (index + 1));
        const swap = shuffled[index];
        shuffled[index] = shuffled[target];
        shuffled[target] = swap;
    }
    return shuffled;
}

export function buildNumberSeries(
    difficulty: DifficultyLevel,
    random: () => number = Math.random,
): NumberSeries {
    for (let attempt = 0; attempt < BUILD_ATTEMPTS; attempt += 1) {
        const kind = pickKind(difficulty, random);
        const terms = buildTerms(kind, difficulty, random);
        // 题面数字必须互不相同，否则既难读又会让选项与题面撞值。
        if (new Set(terms).size !== terms.length) continue;
        const answer = terms[terms.length - 1];
        const visible = terms.slice(0, -1);
        if (visible.includes(answer)) continue;
        return {
            terms,
            answer,
            options: buildSeriesOptions(answer, random, visible),
            kind,
        };
    }
    // 兜底：等差严格单调，必然满足“项互不相同、答案不等于任何已展示项”。
    const terms = arithmetic(difficulty, random);
    const answer = terms[terms.length - 1];
    return {
        terms,
        answer,
        options: buildSeriesOptions(answer, random, terms.slice(0, -1)),
        kind: "arithmetic",
    };
}
