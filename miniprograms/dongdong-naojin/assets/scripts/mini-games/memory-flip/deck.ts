export const FLIP_SYMBOLS: readonly string[] = [
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "★",
];

export function buildDeck(
    pairCount: number,
    random: () => number = Math.random,
): string[] {
    const safePairs = Math.max(
        1,
        Math.min(FLIP_SYMBOLS.length, Math.floor(pairCount)),
    );
    const deck: string[] = [];
    for (let index = 0; index < safePairs; index += 1) {
        const symbol = FLIP_SYMBOLS[index];
        deck.push(symbol, symbol);
    }
    for (let index = deck.length - 1; index > 0; index -= 1) {
        const target = Math.floor(random() * (index + 1));
        const swap = deck[index];
        deck[index] = deck[target];
        deck[target] = swap;
    }
    return deck;
}
