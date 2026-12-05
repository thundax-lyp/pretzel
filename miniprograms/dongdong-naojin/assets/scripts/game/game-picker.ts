import type { GameId } from "../data/game-config.ts";

export function pickNextGame(
    current: GameId,
    pool: readonly GameId[],
    random: () => number = Math.random,
): GameId {
    const candidates = pool.filter((id) => id !== current);
    if (candidates.length === 0) return current;
    const raw = Math.floor(random() * candidates.length);
    const index = Math.max(0, Math.min(candidates.length - 1, raw));
    return candidates[index] ?? current;
}
