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

export interface PlateColors {
    background: string;
    base: string;
    target: string;
    ring: string;
}

export const PLATE_PALETTES: Record<DifficultyLevel, PlateColors> = {
    1: {
        background: "#F2E2C4",
        base: "#C9784A",
        target: "#7C9B6B",
        ring: "#E0C89E",
    },
    2: {
        background: "#F2E2C4",
        base: "#C9784A",
        target: "#8FA07A",
        ring: "#E0C89E",
    },
    3: {
        background: "#F2E2C4",
        base: "#C07A52",
        target: "#A98A5E",
        ring: "#E0C89E",
    },
    4: {
        background: "#F2E2C4",
        base: "#BE7F58",
        target: "#B98F63",
        ring: "#E0C89E",
    },
    5: {
        background: "#F2E2C4",
        base: "#B87F5C",
        target: "#B98B66",
        ring: "#E0C89E",
    },
};

export interface ColorPlateQuestion {
    digit: number;
    options: number[];
}

function randomInt(random: () => number, min: number, max: number): number {
    return min + Math.floor(random() * (max - min + 1));
}

export function buildColorPlateQuestions(
    difficulty: DifficultyLevel,
    random: () => number = Math.random,
): ColorPlateQuestion[] {
    const total = COLOR_PLATE_LIMITS[difficulty].questions;
    const questions: ColorPlateQuestion[] = [];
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
            list[cursor] = list[target];
            list[target] = swap;
        }
        questions.push({ digit, options: list });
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
