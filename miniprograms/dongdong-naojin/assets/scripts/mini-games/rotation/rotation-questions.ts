import type { DifficultyLevel } from "../../data/game-config.ts";

export type Direction = 0 | 1 | 2 | 3;

export type RotationTurn = "cw" | "ccw";

export type RotationDegrees = 90 | 180 | 270 | 360;

export interface RotationLimits {
    questions: number;
    perQuestionMs: number;
}

export const ROTATION_LIMITS: Record<DifficultyLevel, RotationLimits> = {
    1: { questions: 4, perQuestionMs: 9000 },
    2: { questions: 5, perQuestionMs: 8000 },
    3: { questions: 6, perQuestionMs: 7000 },
    4: { questions: 7, perQuestionMs: 6000 },
    5: { questions: 8, perQuestionMs: 5000 },
};

export const ROTATION_DEGREES: readonly RotationDegrees[] = [90, 180, 270, 360];

export const DIRECTIONS: readonly Direction[] = [0, 1, 2, 3];

export interface RotationQuestion {
    start: Direction;
    turn: RotationTurn;
    degrees: RotationDegrees;
    answer: Direction;
    options: Direction[];
}

export function rotateDirection(
    start: Direction,
    turn: RotationTurn,
    degrees: RotationDegrees,
): Direction {
    const steps = (degrees / 90) % 4;
    const delta = turn === "cw" ? steps : (4 - steps) % 4;
    return ((start + delta) % 4) as Direction;
}

export function buildRotationQuestions(
    difficulty: DifficultyLevel,
    random: () => number = Math.random,
): RotationQuestion[] {
    const limits = ROTATION_LIMITS[difficulty];
    const questions: RotationQuestion[] = [];
    for (let index = 0; index < limits.questions; index += 1) {
        const start = Math.floor(random() * DIRECTIONS.length) as Direction;
        const turn: RotationTurn = random() < 0.5 ? "cw" : "ccw";
        const degrees =
            ROTATION_DEGREES[Math.floor(random() * ROTATION_DEGREES.length)];
        const answer = rotateDirection(start, turn, degrees);
        const options = [...DIRECTIONS];
        for (let cursor = options.length - 1; cursor > 0; cursor -= 1) {
            const target = Math.floor(random() * (cursor + 1));
            const swap = options[cursor];
            options[cursor] = options[target];
            options[target] = swap;
        }
        questions.push({ start, turn, degrees, answer, options });
    }
    return questions;
}
