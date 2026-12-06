import { ANIMAL_PORTRAITS } from "../../data/animal-portraits.ts";

export function buildDeck(
    pairCount: number,
    random: () => number = Math.random,
): string[] {
    const safePairs = Math.max(
        1,
        Math.min(ANIMAL_PORTRAITS.length, Math.floor(pairCount)),
    );
    const deck: string[] = [];
    for (let index = 0; index < safePairs; index += 1) {
        const pattern = ANIMAL_PORTRAITS[index];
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
