export function buildSchulteGrid(
    size: number,
    random: () => number = Math.random,
): number[] {
    const safeSize = Math.max(1, Math.floor(size));
    const total = safeSize * safeSize;
    const grid = Array.from({ length: total }, (_, index) => index + 1);
    for (let index = grid.length - 1; index > 0; index -= 1) {
        const target = Math.floor(random() * (index + 1));
        const swap = grid[index];
        grid[index] = grid[target];
        grid[target] = swap;
    }
    return grid;
}
