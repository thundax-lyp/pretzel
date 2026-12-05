import type { DifficultyLevel } from "../../data/game-config.ts";
import {
    FIND_DIFFERENCE_LIMITS,
    type FindDifferenceQuestion,
    type FindDifferenceSpot,
} from "./find-difference-game.ts";

export type DiffKind = "curtain" | "cup" | "books" | "sun" | "pot";

export const DIFF_KINDS: readonly DiffKind[] = [
    "curtain",
    "cup",
    "books",
    "sun",
    "pot",
];

export const CURTAIN_COLORS: readonly string[] = ["#F0A868", "#6FA06B", "#5A8CC8"];
export const CUP_COLORS: readonly string[] = ["#E9834A", "#5A8CC8", "#E2574C"];
export const POT_COLORS: readonly string[] = ["#C98A5A", "#8FA9C6", "#7C9B6B"];

export interface SceneState {
    curtain: string;
    cup: string;
    pot: string;
    books: number;
    sun: boolean;
}

const SPOTS: Record<DiffKind, FindDifferenceSpot> = {
    curtain: {
        id: "curtain",
        kind: "curtain",
        label: "窗帘颜色",
        center: { x: -284, y: 75 },
        hitRadius: 42,
    },
    cup: {
        id: "cup",
        kind: "cup",
        label: "茶杯颜色",
        center: { x: -129, y: -54 },
        hitRadius: 42,
    },
    books: {
        id: "books",
        kind: "books",
        label: "书本数量",
        center: { x: 46, y: -54 },
        hitRadius: 46,
    },
    sun: {
        id: "sun",
        kind: "sun",
        label: "画框太阳",
        center: { x: 229, y: 124 },
        hitRadius: 38,
    },
    pot: {
        id: "pot",
        kind: "pot",
        label: "花盆颜色",
        center: { x: 290, y: -23 },
        hitRadius: 46,
    },
};

export interface ScenePayload {
    question: FindDifferenceQuestion;
    base: SceneState;
    variant: SceneState;
}

function pickDifferent(
    colors: readonly string[],
    current: string,
    random: () => number,
): string {
    const options = colors.filter((color) => color !== current);
    return options[Math.floor(random() * options.length)] ?? current;
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
    const list = [...items];
    for (let index = list.length - 1; index > 0; index -= 1) {
        const target = Math.floor(random() * (index + 1));
        const swap = list[index];
        list[index] = list[target];
        list[target] = swap;
    }
    return list;
}

export function buildSceneQuestion(
    difficulty: DifficultyLevel,
    random: () => number = Math.random,
): ScenePayload {
    const diffCount = FIND_DIFFERENCE_LIMITS[difficulty].diffCount;
    const base: SceneState = {
        curtain: CURTAIN_COLORS[Math.floor(random() * CURTAIN_COLORS.length)],
        cup: CUP_COLORS[Math.floor(random() * CUP_COLORS.length)],
        pot: POT_COLORS[Math.floor(random() * POT_COLORS.length)],
        books: random() < 0.5 ? 1 : 2,
        sun: random() < 0.5,
    };
    const kinds = shuffle(DIFF_KINDS, random).slice(0, diffCount);
    const variant: SceneState = { ...base };
    kinds.forEach((kind) => {
        if (kind === "curtain") {
            variant.curtain = pickDifferent(CURTAIN_COLORS, base.curtain, random);
        } else if (kind === "cup") {
            variant.cup = pickDifferent(CUP_COLORS, base.cup, random);
        } else if (kind === "pot") {
            variant.pot = pickDifferent(POT_COLORS, base.pot, random);
        } else if (kind === "books") {
            variant.books = base.books === 1 ? 2 : 3;
        } else {
            variant.sun = !base.sun;
        }
    });
    const question: FindDifferenceQuestion = {
        id: "G11-living-room",
        name: "客厅",
        diffs: kinds.map((kind) => ({ ...SPOTS[kind], center: { ...SPOTS[kind].center } })),
    };
    return { question, base, variant };
}
