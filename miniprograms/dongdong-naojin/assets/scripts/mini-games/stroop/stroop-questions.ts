import type { DifficultyLevel } from "../../data/game-config.ts";

export interface StroopLimits {
    colors: number;
    questions: number;
    perQuestionMs: number;
}

export const STROOP_LIMITS: Record<DifficultyLevel, StroopLimits> = {
    1: { colors: 2, questions: 4, perQuestionMs: 8000 },
    2: { colors: 3, questions: 5, perQuestionMs: 7000 },
    3: { colors: 4, questions: 6, perQuestionMs: 6000 },
    4: { colors: 5, questions: 7, perQuestionMs: 5000 },
    5: { colors: 5, questions: 8, perQuestionMs: 4000 },
};

export interface StroopColor {
    name: string;
    hex: string;
}

export const STROOP_COLORS: readonly StroopColor[] = [
    { name: "红", hex: "#E25B4A" },
    { name: "蓝", hex: "#1F6FD0" },
    { name: "绿", hex: "#3E7A55" },
    { name: "黄", hex: "#E0A800" },
    { name: "紫", hex: "#7B5BB6" },
];

export interface StroopQuestion {
    word: number;
    display: number;
    ask: number;
}

export function buildStroopQuestions(
    limits: StroopLimits,
    random: () => number = Math.random,
): StroopQuestion[] {
    const colors = Math.max(1, Math.min(STROOP_COLORS.length, limits.colors));
    const questions: StroopQuestion[] = [];
    for (let index = 0; index < limits.questions; index += 1) {
        const word = Math.floor(random() * colors);
        const display = Math.floor(random() * colors);
        let ask = display;
        if (colors > 1 && random() < 0.5) {
            const offset = 1 + Math.floor(random() * (colors - 1));
            ask = (display + offset) % colors;
        }
        questions.push({ word, display, ask });
    }
    return questions;
}

export function isStroopTruthful(question: StroopQuestion): boolean {
    return question.ask === question.display;
}
