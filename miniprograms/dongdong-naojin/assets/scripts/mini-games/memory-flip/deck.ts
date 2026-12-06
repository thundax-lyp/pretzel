export const FLIP_ATLASES = {
    "4leg": { width: 1536, height: 1024 },
    "0leg": { width: 2128, height: 739 },
} as const;

export type FlipAtlasId = keyof typeof FLIP_ATLASES;

export interface FlipRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface FlipPattern {
    id: string;
    atlas: FlipAtlasId;
    rect: FlipRect;
}

export const FLIP_PATTERNS: readonly FlipPattern[] = [
    { id: "sea-lion", atlas: "4leg", rect: { x: 4, y: 4, width: 214, height: 194 } },
    { id: "snake", atlas: "0leg", rect: { x: 6, y: 138, width: 321, height: 321 } },
    { id: "seal", atlas: "4leg", rect: { x: 228, y: 4, width: 202, height: 194 } },
    { id: "starfish", atlas: "0leg", rect: { x: 340, y: 138, width: 279, height: 321 } },
    { id: "pig", atlas: "4leg", rect: { x: 442, y: 4, width: 219, height: 194 } },
    { id: "jellyfish", atlas: "0leg", rect: { x: 632, y: 138, width: 282, height: 321 } },
    { id: "dog", atlas: "4leg", rect: { x: 672, y: 4, width: 210, height: 194 } },
    { id: "seahorse", atlas: "0leg", rect: { x: 926, y: 138, width: 281, height: 321 } },
    { id: "cow", atlas: "4leg", rect: { x: 894, y: 4, width: 214, height: 194 } },
    { id: "shark", atlas: "0leg", rect: { x: 1220, y: 138, width: 285, height: 321 } },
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
