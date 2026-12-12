import type { DifficultyLevel } from "../../data/game-config.ts";

export interface ArithmeticQuestion {
    text: string;
    answer: number;
    options: number[];
}

export const ARITHMETIC_LIMITS: Record<DifficultyLevel, number> = {
    1: 5,
    2: 6,
    3: 7,
    4: 8,
    5: 9,
};

export const ARITHMETIC_TIME_LIMITS: Record<DifficultyLevel, number> = {
    1: 120000,
    2: 110000,
    3: 100000,
    4: 90000,
    5: 70000,
};
export const ARITHMETIC_TIME_WARN_MS = 10000;
export const ARITHMETIC_WRONG_PENALTY_MS = 2000;

function randomInt(random: () => number, min: number, max: number): number {
    return min + Math.floor(random() * (max - min + 1));
}

function buildOptions(answer: number, random: () => number): number[] {
    const options = new Set<number>([answer]);
    const deltas = [1, -1, 2, -2, 3, -3, 4, -4, 10, -10];
    for (const delta of deltas) {
        if (options.size >= 4) break;
        const candidate = answer + delta;
        if (candidate >= 0) options.add(candidate);
    }
    let fallback = answer + 5;
    while (options.size < 4) {
        options.add(fallback);
        fallback += 1;
    }
    const list = Array.from(options);
    for (let index = list.length - 1; index > 0; index -= 1) {
        const target = Math.floor(random() * (index + 1));
        const swap = list[index];
        list[index] = list[target];
        list[target] = swap;
    }
    return list;
}

function buildWithin20(random: () => number): { text: string; answer: number } {
    if (random() < 0.5) {
        const left = randomInt(random, 1, 18);
        const right = randomInt(random, 1, 20 - left);
        return { text: `${left} + ${right}`, answer: left + right };
    }
    const left = randomInt(random, 2, 20);
    const right = randomInt(random, 1, left);
    return { text: `${left} - ${right}`, answer: left - right };
}

function buildTwoDigit(random: () => number): { text: string; answer: number } {
    if (random() < 0.5) {
        const left = randomInt(random, 10, 89);
        const right = randomInt(random, 10, 99 - left);
        return { text: `${left} + ${right}`, answer: left + right };
    }
    const left = randomInt(random, 20, 99);
    const right = randomInt(random, 10, left);
    return { text: `${left} - ${right}`, answer: left - right };
}

function buildTableTimesDivide(random: () => number): {
    text: string;
    answer: number;
} {
    const left = randomInt(random, 1, 9);
    const right = randomInt(random, 1, 9);
    if (random() < 0.5) {
        return { text: `${left} × ${right}`, answer: left * right };
    }
    return { text: `${left * right} ÷ ${left}`, answer: right };
}

function buildTwoStep(random: () => number): { text: string; answer: number } {
    if (random() < 0.5) {
        const first = randomInt(random, 1, 9);
        const second = randomInt(random, 1, 9);
        const third = randomInt(random, 1, 9);
        return {
            text: `${first} + ${second} × ${third}`,
            answer: first + second * third,
        };
    }
    const first = randomInt(random, 2, 9);
    const second = randomInt(random, 1, 9);
    const third = randomInt(random, 0, first * second);
    return {
        text: `${first} × ${second} - ${third}`,
        answer: first * second - third,
    };
}

export function buildArithmeticQuestion(
    difficulty: DifficultyLevel,
    random: () => number = Math.random,
): ArithmeticQuestion {
    let base: { text: string; answer: number };
    if (difficulty <= 2) base = buildWithin20(random);
    else if (difficulty === 3) base = buildTwoDigit(random);
    else if (difficulty === 4) base = buildTableTimesDivide(random);
    else base = buildTwoStep(random);
    return {
        text: base.text,
        answer: base.answer,
        options: buildOptions(base.answer, random),
    };
}

export function buildArithmeticQuestions(
    difficulty: DifficultyLevel,
    random: () => number = Math.random,
): ArithmeticQuestion[] {
    return Array.from({ length: ARITHMETIC_LIMITS[difficulty] }, () =>
        buildArithmeticQuestion(difficulty, random),
    );
}
