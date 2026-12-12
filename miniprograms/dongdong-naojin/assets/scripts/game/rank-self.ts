/**
 * 自己在好友榜中的名次。
 * 好友数据只能由开放数据域读取，开放数据域算出名次后写回本机 KV，
 * 主域再读取该 KV 展示到底部固定栏。
 */

export const SELF_RANK_KEY = "mgrank_self";

export type SelfRankKind = "week" | "history";

export function formatSelfRank(rank: number | null): string {
    if (rank === null || !Number.isInteger(rank) || rank < 1) return "—";
    return `${rank}`;
}

/** 校验开放数据域写回的名次；周榜名次过期或模式不匹配时视为未知。 */
export function parseSelfRank(
    value: unknown,
    kind: SelfRankKind,
    weekKey: string,
): number | null {
    if (typeof value !== "string") return null;
    try {
        const record: unknown = JSON.parse(value);
        if (typeof record !== "object" || record === null) return null;
        const { mode, rank, week } = record as {
            mode?: unknown;
            rank?: unknown;
            week?: unknown;
        };
        if (mode !== kind) return null;
        if (kind === "week" && week !== weekKey) return null;
        if (typeof rank !== "number" || !Number.isInteger(rank)) return null;
        if (rank < 1 || rank > 9999) return null;
        return rank;
    } catch {
        return null;
    }
}
