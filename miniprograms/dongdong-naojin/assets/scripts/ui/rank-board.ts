import { getRankSync, type RankSync } from "../game/rank-sync.ts";
import { getBeijingWeekKey } from "../game/rank-score.ts";
import { formatSelfRank } from "../game/rank-self.ts";

export { getBeijingWeekKey };

export type RankBoardKind = "week" | "history";

export interface RankEntry {
    name: string;
    score: number;
}

export interface RankRow {
    rank: number;
    rankText: string;
    name: string;
    scoreText: string;
    avatarText: string;
    isSelf: boolean;
}

export interface RankView {
    /** 好友列表需要开放数据域，主域侧始终为 false。 */
    available: boolean;
    rows: RankRow[];
    selfRow: RankRow;
}

export function formatScore(score: number): string {
    return `${Math.max(0, Math.round(score))} 分`;
}

export function shortenName(name: string, maxChars: number): string {
    if (maxChars <= 0) return "…";
    const chars = Array.from(name);
    if (chars.length <= maxChars) return name;
    return `${chars.slice(0, maxChars).join("")}…`;
}

export function buildRankRows(entries: RankEntry[]): RankRow[] {
    return entries.map((entry, index) => ({
        rank: index + 1,
        rankText: `${index + 1}`,
        name: shortenName(entry.name, 7),
        scoreText: formatScore(entry.score),
        avatarText: Array.from(entry.name)[0] ?? "?",
        isSelf: false,
    }));
}

export function buildSelfRow(score: number, rank: number | null): RankRow {
    return {
        rank: rank ?? 0,
        rankText: formatSelfRank(rank),
        name: "我",
        scoreText: formatScore(score),
        avatarText: "我",
        isSelf: true,
    };
}

/**
 * 读取排行榜自身数据。
 * 好友列表由开放数据域绘制，主域只提供自己的周榜/历史榜分数；
 * 好友名次由开放数据域回写到本机 KV，未取到时序号显示「—」。
 */
export function loadRankView(
    kind: RankBoardKind,
    sync?: RankSync,
    selfRank: number | null = null,
): RankView {
    const rank = sync ?? getRankSync();
    const score =
        kind === "week" ? rank.getWeeklyScore() : rank.getTotalScore();
    return {
        available: false,
        rows: [],
        selfRow: buildSelfRow(score, selfRank),
    };
}
