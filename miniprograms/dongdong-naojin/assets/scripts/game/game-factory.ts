import type {
    GameConfig,
    GameId,
    IBrainGame,
} from "../data/game-config.ts";

export type GameConstructor = new (config: GameConfig) => IBrainGame;

const registry = new Map<GameId, GameConstructor>();

export function registerGame(
    gameId: GameId,
    constructor: GameConstructor,
): void {
    registry.set(gameId, constructor);
}

export function createBrainGame(config: GameConfig): IBrainGame {
    const GameConstructor = registry.get(config.gameId);
    if (!GameConstructor) {
        throw new Error(`game not registered: ${config.gameId}`);
    }
    return new GameConstructor(config);
}

export function getRegisteredGameIds(): GameId[] {
    return Array.from(registry.keys());
}