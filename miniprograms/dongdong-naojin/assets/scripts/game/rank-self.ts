export function formatSelfRank(rank: number | null): string {
    if (rank === null || !Number.isInteger(rank) || rank < 1) return "—";
    return `${rank}`;
}
