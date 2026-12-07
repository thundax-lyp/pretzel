import type { DifficultyLevel } from "../../data/game-config.ts";

export type SeriesKind =
    | "arithmetic"
    | "geometric"
    | "interleaved"
    | "square"
    | "second-order"
    | "fibonacci";

export interface NumberSeries {
    terms: number[];
    answer: number;
    options: number[];
    kind: SeriesKind;
}

export const SERIES_TERM_COUNT = 6;

function randomInt(random: () => number, min: number, max: number): number {
    return min + Math.floor(random() * (max - min + 1));
}

function arithmetic(
    random: () => number,
    stepMin: number,
    stepMax: number,
    startMin: number,
    startMax: number,
): number[] {
    const step = randomInt(random, stepMin, stepMax);
    const start = randomInt(random, startMin, startMax);
    return Array.from(
        { length: SERIES_TERM_COUNT },
        (_, index) => start + step * index,
    );
}

function geometric(random: () => number): number[] {
    const start = randomInt(random, 1, 3);
    return Array.from(
        { length: SERIES_TERM_COUNT },
        (_, index) => start * 2 ** index,
    );
}

function interleaved(random: () => number): number[] {
    const stepA = randomInt(random, 2, 4);
    const stepB = randomInt(random, 2, 4);
    const startA = randomInt(random, 1, 6);
    const startB = randomInt(random, 2, 8);
    const terms: number[] = [];
    for (let index = 0; index < SERIES_TERM_COUNT / 2; index += 1) {
        terms.push(startA + stepA * index);
        terms.push(startB + stepB * index);
    }
    return terms;
}

function square(random: () => number): number[] {
    const offset = randomInt(random, 1, 2);
    const shift = randomInt(random, 0, 3);
    return Array.from(
        { length: SERIES_TERM_COUNT },
        (_, index) => (index + offset) ** 2 + shift,
    );
}

function secondOrder(random: () => number): number[] {
    const start = randomInt(random, 1, 6);
    const diff = randomInt(random, 2, 4);
    const increment = randomInt(random, 1, 3);
    const terms: number[] = [start];
    let current = start;
    for (let index = 1; index < SERIES_TERM_COUNT; index += 1) {
        current += diff + increment * (index - 1);
        terms.push(current);
    }
    return terms;
}

function fibonacci(random: () => number): number[] {
    const first = randomInt(random, 1, 5);
    const second = randomInt(random, 2, 6);
    const terms: number[] = [first, second];
    while (terms.length < SERIES_TERM_COUNT) {
        terms.push(terms[terms.length - 1] + terms[terms.length - 2]);
    }
    return terms;
}

function pickKind(
    difficulty: DifficultyLevel,
    random: () => number,
): SeriesKind {
    switch (difficulty) {
        case 1:
        case 2:
            return "arithmetic";
        case 3:
            return random() < 0.5 ? "geometric" : "interleaved";
        case 4:
            return random() < 0.5 ? "square" : "second-order";
        default:
            return "fibonacci";
    }
}

function buildTerms(
    kind: SeriesKind,
    difficulty: DifficultyLevel,
    random: () => number,
): number[] {
    if (kind === "geometric") return geometric(random);
    if (kind === "interleaved") return interleaved(random);
    if (kind === "square") return square(random);
    if (kind === "second-order") return secondOrder(random);
    if (kind === "fibonacci") return fibonacci(random);
    return difficulty === 1
        ? arithmetic(random, 1, 3, 2, 12)
        : arithmetic(random, 1, 5, 3, 20);
}

export function buildSeriesOptions(
    answer: number,
    random: () => number,
): number[] {
    const options = new Set<number>([answer]);
    const deltas = [2, -2, 3, -3, 1, -1, 4, -4, 5, -5];
    for (const delta of deltas) {
        if (options.size >= 4) break;
        const candidate = answer + delta;
        if (candidate >= 0) options.add(candidate);
    }
    let fallback = answer + 6;
    while (options.size < 4) {
        options.add(fallback);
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
    const kind = pickKind(difficulty, random);
    const terms = buildTerms(kind, difficulty, random);
    const answer = terms[terms.length - 1];
    return {
        terms,
        answer,
        options: buildSeriesOptions(answer, random),
        kind,
    };
}
