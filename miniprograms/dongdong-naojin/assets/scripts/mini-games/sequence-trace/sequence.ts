export function buildSequence(
    steps: number,
    cellCount: number,
    random: () => number = Math.random,
): number[] {
    const safeCells = Math.max(1, Math.floor(cellCount));
    const pool = Array.from({ length: safeCells }, (_, index) => index);
    for (let index = pool.length - 1; index > 0; index -= 1) {
        const target = Math.floor(random() * (index + 1));
        const swap = pool[index];
        pool[index] = pool[target];
        pool[target] = swap;
    }
    return pool.slice(0, Math.max(0, Math.min(Math.floor(steps), pool.length)));
}
