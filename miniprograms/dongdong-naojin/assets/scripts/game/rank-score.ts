// 好友排行榜计分规则：周榜使用微信开放数据域 KV（mgrank），
// 历史榜使用云函数累计后写回微信 KV（mgrank_total）。
export const WEEK_RANK_KEY = "mgrank";
export const HISTORY_RANK_KEY = "mgrank_total";

const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface WeeklyRankState {
    /** 北京时间本周周一日期，形如 2026-12-07。 */
    weekKey: string;
    /** 本周累计积分。 */
    score: number;
}

/** 北京时间自然周标识；每周一 00:00 切换到新的一周。 */
export function getBeijingWeekKey(timestampMs: number): string {
    const shifted = timestampMs + BEIJING_OFFSET_MS;
    const dayIndex = Math.floor(shifted / DAY_MS);
    const sinceMonday = (dayIndex + 3) % 7;
    const date = new Date(shifted - sinceMonday * DAY_MS);
    const month = `${date.getUTCMonth() + 1}`.padStart(2, "0");
    const day = `${date.getUTCDate()}`.padStart(2, "0");
    return `${date.getUTCFullYear()}-${month}-${day}`;
}

/** 生成微信开放数据域要求的 KV 值格式。 */
export function formatRankKv(score: number, timestampMs: number): string {
    const safeScore = Number.isFinite(score)
        ? Math.max(0, Math.floor(score))
        : 0;
    return JSON.stringify({
        wxgame: {
            score: safeScore,
            update_time: Math.floor(timestampMs / 1000),
        },
    });
}

export interface ParsedRankKv {
    score: number;
    updatedAtMs: number;
}

/** 容错解析微信 KV，格式非法时返回 null。 */
export function parseRankKv(value: unknown): ParsedRankKv | null {
    if (typeof value !== "string") return null;
    try {
        const parsed = JSON.parse(value) as {
            wxgame?: { score?: unknown; update_time?: unknown };
        };
        const score = Number(parsed?.wxgame?.score);
        if (!Number.isFinite(score) || score < 0) return null;
        const updated = Number(parsed?.wxgame?.update_time);
        return {
            score: Math.floor(score),
            updatedAtMs:
                Number.isFinite(updated) && updated > 0 ? updated * 1000 : 0,
        };
    } catch {
        return null;
    }
}

/**
 * 读取微信 KV 中的本周分数。
 * 微信后台按周清零，因此 update_time 不属于当前自然周时一律视为 0。
 */
export function weeklyScoreFromKv(rawKv: unknown, nowMs: number): number {
    const parsed = parseRankKv(rawKv);
    if (parsed === null) return 0;
    if (parsed.updatedAtMs > 0) {
        const updatedWeek = getBeijingWeekKey(parsed.updatedAtMs);
        if (updatedWeek !== getBeijingWeekKey(nowMs)) return 0;
    }
    return parsed.score;
}

/** 归一化本地周榜缓存，跨周自动归零。 */
export function normalizeWeekly(raw: unknown, nowMs: number): WeeklyRankState {
    const weekKey = getBeijingWeekKey(nowMs);
    if (typeof raw !== "object" || raw === null) return { weekKey, score: 0 };
    const state = raw as Partial<WeeklyRankState>;
    const score =
        typeof state.score === "number" && state.score > 0
            ? Math.floor(state.score)
            : 0;
    if (state.weekKey !== weekKey) return { weekKey, score: 0 };
    return { weekKey, score };
}

/** 将本局得分累加到本周积分，跨周时先重置。 */
export function addWeeklyScore(
    raw: unknown,
    delta: number,
    nowMs: number,
): WeeklyRankState {
    const current = normalizeWeekly(raw, nowMs);
    const gained = Number.isFinite(delta) && delta > 0 ? Math.floor(delta) : 0;
    return {
        weekKey: current.weekKey,
        score: current.score + gained,
    };
}
