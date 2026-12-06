import type { DifficultyLevel, GameId } from "../data/game-config.ts";
import { GAME_IDS } from "../data/game-config.ts";
import { StorageManager } from "../core/storage-manager.ts";
import { DifficultyManager } from "./difficulty-manager.ts";

export const DAILY_PROGRESS_STORAGE_KEY = "dongdong-naojin/daily-progress";

export interface DailyProgressState {
    /** 上次进入游戏的本地日期，格式 YYYY-MM-DD */
    date: string;
    /** 当前周期难度等级 1～5，每日首次进入重置为 1 */
    cycleLevel: DifficultyLevel;
    /** 当前周期内已成功通关的玩法 id（去重），集齐 11 种即完成一轮 */
    cleared: GameId[];
}

export interface DailyChallenge {
    gameId: GameId;
    difficulty: DifficultyLevel;
}

const INITIAL_CYCLE_LEVEL: DifficultyLevel = 1;
const MAX_CYCLE_LEVEL = DifficultyManager.MAX_LEVEL;

export function formatLocalDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function isValidGameId(value: unknown): value is GameId {
    return (
        typeof value === "string" &&
        (GAME_IDS as readonly string[]).includes(value)
    );
}

function clampCycleLevel(value: unknown): DifficultyLevel {
    const numeric =
        typeof value === "number" && Number.isFinite(value)
            ? Math.floor(value)
            : INITIAL_CYCLE_LEVEL;
    if (numeric <= INITIAL_CYCLE_LEVEL) return INITIAL_CYCLE_LEVEL;
    if (numeric >= MAX_CYCLE_LEVEL) return MAX_CYCLE_LEVEL;
    return numeric as DifficultyLevel;
}

function createFreshState(date: string): DailyProgressState {
    return { date, cycleLevel: INITIAL_CYCLE_LEVEL, cleared: [] };
}

/**
 * 每日玩法进度管理器。
 *
 * 规则：
 * - 每日首次进入游戏时，清空本地进度，难度重置为 1（最简单层级）。
 * - 一个周期内难度固定为当前周期等级；成功通关的玩法不再在本轮出现，
 *   下一局从「尚未通关」的玩法中随机选取。
 * - 集齐全部 11 种玩法后，整体难度提升一级（上限 5），开启新一轮循环。
 * - 仅 success=true 的局计入通关；失败不推进、不清空。
 * - 全部状态保存在本地 StorageManager，不请求远程。
 */
export class DailyProgressManager {
    private readonly storage: StorageManager;
    private readonly random: () => number;
    private readonly clock: () => Date;

    constructor(
        storage?: StorageManager,
        deps?: { random?: () => number; clock?: () => Date },
    ) {
        this.storage = storage ?? new StorageManager();
        this.random = deps?.random ?? Math.random;
        this.clock = deps?.clock ?? (() => new Date());
    }

    /** 读取并规范化状态；跨天则完全重置。 */
    private load(): DailyProgressState {
        const today = formatLocalDate(this.clock());
        const raw = this.storage.get<Partial<DailyProgressState> | null>(
            DAILY_PROGRESS_STORAGE_KEY,
            null,
        );
        if (raw === null || typeof raw !== "object") {
            const fresh = createFreshState(today);
            this.save(fresh);
            return fresh;
        }
        if (raw.date !== today) {
            const fresh = createFreshState(today);
            this.save(fresh);
            return fresh;
        }
        const cleared = Array.isArray(raw.cleared)
            ? raw.cleared.filter(isValidGameId)
            : [];
        return {
            date: today,
            cycleLevel: clampCycleLevel(raw.cycleLevel),
            cleared: Array.from(new Set(cleared)) as GameId[],
        };
    }

    private save(state: DailyProgressState): void {
        this.storage.set(DAILY_PROGRESS_STORAGE_KEY, state);
    }

    /** 只读快照，触发跨天重置检查。 */
    getSnapshot(): DailyProgressState {
        return this.load();
    }

    /** 决定下一局玩法与难度；集齐 11 种时自动升轮并持久化。 */
    nextChallenge(): DailyChallenge {
        const state = this.load();
        let candidates = GAME_IDS.filter(
            (id) => !state.cleared.includes(id),
        );
        let cycleLevel = state.cycleLevel;
        if (candidates.length === 0) {
            cycleLevel = Math.min(
                state.cycleLevel + 1,
                MAX_CYCLE_LEVEL,
            ) as DifficultyLevel;
            candidates = GAME_IDS.slice();
            this.save({ date: state.date, cycleLevel, cleared: [] });
        }
        const rawIndex = Math.floor(this.random() * candidates.length);
        const index = Math.max(0, Math.min(candidates.length - 1, rawIndex));
        const gameId = candidates[index] ?? GAME_IDS[0];
        return { gameId, difficulty: cycleLevel };
    }

    /** 成功通关后记录；重复通关同一种不重复计入。 */
    markCleared(gameId: GameId): void {
        const state = this.load();
        if (state.cleared.includes(gameId)) return;
        this.save({ ...state, cleared: [...state.cleared, gameId] });
    }

    /** 强制重置为今日初始状态（测试 / 调试用）。 */
    resetToday(): void {
        this.save(createFreshState(formatLocalDate(this.clock())));
    }
}
