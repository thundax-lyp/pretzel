export const FLIP_ATLAS = {
    id: "animal-portraits",
    width: 512,
    height: 640,
    rows: 5,
    columns: 4,
} as const;

export interface FlipRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface FlipPattern {
    id: string;
    row: number;
    column: number;
}

export function getFlipPatternRect(pattern: FlipPattern): FlipRect {
    const width = FLIP_ATLAS.width / FLIP_ATLAS.columns;
    const height = FLIP_ATLAS.height / FLIP_ATLAS.rows;
    return {
        x: pattern.column * width,
        y: pattern.row * height,
        width,
        height,
    };
}

export const FLIP_PATTERNS: readonly FlipPattern[] = [
    { id: "snake", row: 0, column: 0 },
    { id: "frog", row: 0, column: 1 },
    { id: "crab", row: 0, column: 2 },
    { id: "dinosaur", row: 0, column: 3 },
    { id: "pig", row: 1, column: 0 },
    { id: "elephant", row: 1, column: 1 },
    { id: "whale", row: 1, column: 2 },
    { id: "lion", row: 1, column: 3 },
    { id: "tiger", row: 2, column: 0 },
    { id: "rabbit", row: 2, column: 1 },
    { id: "panda", row: 2, column: 2 },
    { id: "donkey", row: 2, column: 3 },
    { id: "dog", row: 3, column: 0 },
    { id: "skunk", row: 3, column: 1 },
    { id: "raccoon", row: 3, column: 2 },
    { id: "frog-prince", row: 3, column: 3 },
    { id: "giraffe", row: 4, column: 0 },
    { id: "penguin", row: 4, column: 1 },
    { id: "fox", row: 4, column: 2 },
    { id: "chick", row: 4, column: 3 },
];

export function buildDeck(
    pairCount: number,
    random: () => number = Math.random,
): string[] {
    const safePairs = Math.max(
        1,
        Math.min(FLIP_PATTERNS.length, Math.floor(pairCount)),
    );
    const deck: string[] = [];
    for (let index = 0; index < safePairs; index += 1) {
        const pattern = FLIP_PATTERNS[index];
        deck.push(pattern.id, pattern.id);
    }
    for (let index = deck.length - 1; index > 0; index -= 1) {
        const target = Math.floor(random() * (index + 1));
        const swap = deck[index];
        deck[index] = deck[target];
        deck[target] = swap;
    }
    return deck;
}
