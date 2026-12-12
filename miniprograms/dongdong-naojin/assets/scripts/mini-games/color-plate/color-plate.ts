import type { DifficultyLevel } from "../../data/game-config.ts";

export interface ColorPlateLimits {
    questions: number;
    perQuestionMs: number;
}

export const COLOR_PLATE_LIMITS: Record<DifficultyLevel, ColorPlateLimits> = {
    1: { questions: 3, perQuestionMs: 12000 },
    2: { questions: 4, perQuestionMs: 11000 },
    3: { questions: 5, perQuestionMs: 10000 },
    4: { questions: 6, perQuestionMs: 9000 },
    5: { questions: 8, perQuestionMs: 8000 },
};

/** 警示窗口占每题时长的比例；每题只有 8～12 秒，固定 10 秒会让整题都变红。 */
export const COLOR_PLATE_WARN_RATIO = 0.35;

/** 按每题时长算出警示窗口，至少保留 1 秒。 */
export function colorPlateWarnMs(perQuestionMs: number): number {
    return Math.max(1000, Math.round(perQuestionMs * COLOR_PLATE_WARN_RATIO));
}

/**
 * 图版样式。每道题随机轮换，避免整局只有一种图版。
 * 同一图版内目标数字与底图使用相同形状、只用颜色区分，保证仍是色彩辨识任务。
 */
export type PlateStyle = "dot" | "ring" | "square";

export const PLATE_STYLES: readonly PlateStyle[] = ["dot", "ring", "square"];

export interface PlateColors {
    background: string;
    base: string;
    target: string;
    ring: string;
}

export interface PlateColorPair {
    base: string;
    target: string;
}

/** 四组近似配色，每题轮换其中一组，同一难度内保持相近的色差强度。 */
export const PLATE_COLOR_PAIRS: readonly PlateColorPair[] = [
    { base: "#C9784A", target: "#7C9B6B" },
    { base: "#6F86B0", target: "#9B84B8" },
    { base: "#A9764E", target: "#8D8F52" },
    { base: "#5F9296", target: "#88A87A" },
];

/** 目标色向底色靠拢的比例：难度越高，色差越小。 */
const PLATE_SIMILARITY: Record<DifficultyLevel, number> = {
    1: 0,
    2: 0.15,
    3: 0.3,
    4: 0.45,
    5: 0.58,
};

const PLATE_BACKGROUND = "#F2E2C4";
const PLATE_RING = "#E0C89E";

function toHex(value: number): string {
    const clamped = Math.max(0, Math.min(255, Math.round(value)));
    return clamped.toString(16).padStart(2, "0").toUpperCase();
}

function parseHex(hex: string): [number, number, number] {
    return [
        parseInt(hex.slice(1, 3), 16),
        parseInt(hex.slice(3, 5), 16),
        parseInt(hex.slice(5, 7), 16),
    ];
}

/** 按比例把目标色混合到底色，比例越大两者越接近。 */
export function mixPlateColor(from: string, to: string, ratio: number): string {
    const start = parseHex(from);
    const end = parseHex(to);
    const mix = (index: number): string =>
        toHex(
            (start[index] as number) +
                ((end[index] as number) - (start[index] as number)) * ratio,
        );
    return `#${mix(0)}${mix(1)}${mix(2)}`;
}

export function buildPlateColors(
    difficulty: DifficultyLevel,
    pairIndex: number,
): PlateColors {
    const pair =
        PLATE_COLOR_PAIRS[
            ((pairIndex % PLATE_COLOR_PAIRS.length) +
                PLATE_COLOR_PAIRS.length) %
                PLATE_COLOR_PAIRS.length
        ] ?? PLATE_COLOR_PAIRS[0];
    const base = pair?.base ?? "#C9784A";
    const target = pair?.target ?? "#7C9B6B";
    return {
        background: PLATE_BACKGROUND,
        base,
        target: mixPlateColor(target, base, PLATE_SIMILARITY[difficulty]),
        ring: PLATE_RING,
    };
}

export interface ColorPlateQuestion {
    digit: number;
    options: number[];
    style: PlateStyle;
    colors: PlateColors;
}

function randomInt(random: () => number, min: number, max: number): number {
    return min + Math.floor(random() * (max - min + 1));
}

const VARIANT_COUNT = PLATE_STYLES.length * PLATE_COLOR_PAIRS.length;

/** 抽取本局第 n 题的图版组合；与上一题相同时顺延一格，保证同一局内不会连续出现同一种图版。 */
function nextVariant(random: () => number, previous: number): number {
    const raw = Math.floor(random() * VARIANT_COUNT);
    const index = Math.max(0, Math.min(VARIANT_COUNT - 1, raw));
    return index === previous ? (index + 1) % VARIANT_COUNT : index;
}

export function buildColorPlateQuestions(
    difficulty: DifficultyLevel,
    random: () => number = Math.random,
): ColorPlateQuestion[] {
    const total = COLOR_PLATE_LIMITS[difficulty].questions;
    const questions: ColorPlateQuestion[] = [];
    let previousVariant = -1;
    for (let index = 0; index < total; index += 1) {
        const digit = randomInt(random, 0, 9);
        const options = new Set<number>([digit]);
        for (let offset = 1; offset <= 9 && options.size < 4; offset += 1) {
            options.add((digit + offset) % 10);
        }
        const list = Array.from(options);
        for (let cursor = list.length - 1; cursor > 0; cursor -= 1) {
            const target = Math.floor(random() * (cursor + 1));
            const swap = list[cursor];
            list[cursor] = list[target] as number;
            list[target] = swap as number;
        }
        const variant = nextVariant(random, previousVariant);
        previousVariant = variant;
        const style =
            PLATE_STYLES[Math.floor(variant / PLATE_COLOR_PAIRS.length)] ??
            "dot";
        questions.push({
            digit,
            options: list,
            style,
            colors: buildPlateColors(
                difficulty,
                variant % PLATE_COLOR_PAIRS.length,
            ),
        });
    }
    return questions;
}

export interface Point {
    x: number;
    y: number;
}

export interface Segment {
    from: Point;
    to: Point;
}

const SEGMENTS: Record<string, Segment> = {
    a: { from: { x: -50, y: 150 }, to: { x: 50, y: 150 } },
    b: { from: { x: 65, y: 140 }, to: { x: 65, y: 10 } },
    c: { from: { x: 65, y: -10 }, to: { x: 65, y: -140 } },
    d: { from: { x: -50, y: -150 }, to: { x: 50, y: -150 } },
    e: { from: { x: -65, y: -10 }, to: { x: -65, y: -140 } },
    f: { from: { x: -65, y: 140 }, to: { x: -65, y: 10 } },
    g: { from: { x: -50, y: 0 }, to: { x: 50, y: 0 } },
};

const DIGIT_SEGMENTS: Record<number, string[]> = {
    0: ["a", "b", "c", "d", "e", "f"],
    1: ["b", "c"],
    2: ["a", "b", "g", "e", "d"],
    3: ["a", "b", "g", "c", "d"],
    4: ["f", "g", "b", "c"],
    5: ["a", "f", "g", "c", "d"],
    6: ["a", "f", "g", "e", "c", "d"],
    7: ["a", "b", "c"],
    8: ["a", "b", "c", "d", "e", "f", "g"],
    9: ["a", "b", "c", "d", "f", "g"],
};

function distanceToSegment(x: number, y: number, segment: Segment): number {
    const dx = segment.to.x - segment.from.x;
    const dy = segment.to.y - segment.from.y;
    const lengthSquared = dx * dx + dy * dy;
    const t =
        lengthSquared === 0
            ? 0
            : Math.max(
                  0,
                  Math.min(
                      1,
                      ((x - segment.from.x) * dx + (y - segment.from.y) * dy) /
                          lengthSquared,
                  ),
              );
    const px = segment.from.x + t * dx;
    const py = segment.from.y + t * dy;
    return Math.hypot(x - px, y - py);
}

export function isDigitDot(
    x: number,
    y: number,
    digit: number,
    halfWidth: number,
): boolean {
    const names = DIGIT_SEGMENTS[digit] ?? [];
    return names.some((name) => {
        const segment = SEGMENTS[name];
        return (
            segment !== undefined &&
            distanceToSegment(x, y, segment) <= halfWidth
        );
    });
}
