import { GameManager } from "../core/game-manager.ts";

export type RankBoardKind = "week" | "history";

export interface RankEntry {
    name: string;
    score: number;
}

export interface RankRow {
    rank: number;
    name: string;
    scoreText: string;
    avatarText: string;
    isSelf: boolean;
}

export interface RankView {
    available: boolean;
    rows: RankRow[];
    selfRow: RankRow;
}

const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function formatDateKey(beijingShiftedMs: number): string {
    const date = new Date(beijingShiftedMs);
    const month = `${date.getUTCMonth() + 1}`.padStart(2, "0");
    const day = `${date.getUTCDate()}`.padStart(2, "0");
    return `${date.getUTCFullYear()}-${month}-${day}`;
}

export function getBeijingWeekKey(timestampMs: number): string {
    const shifted = timestampMs + BEIJING_OFFSET_MS;
    const dayIndex = Math.floor(shifted / DAY_MS);
    const sinceMonday = (dayIndex + 3) % 7;
    return formatDateKey(shifted - sinceMonday * DAY_MS);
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
        name: shortenName(entry.name, 7),
        scoreText: formatScore(entry.score),
        avatarText: Array.from(entry.name)[0] ?? "?",
        isSelf: false,
    }));
}

export function buildSelfRow(score: number, rank: number): RankRow {
    return {
        rank,
        name: "我",
        scoreText: formatScore(score),
        avatarText: "我",
        isSelf: true,
    };
}

function loadFriendEntries(): RankEntry[] | null {
    return null;
}

export function loadRankView(manager?: GameManager): RankView {
    const score = (manager ?? new GameManager()).restoreSessionScore();
    const entries = loadFriendEntries();
    return {
        available: entries !== null,
        rows: entries === null ? [] : buildRankRows(entries),
        selfRow: buildSelfRow(score, entries === null ? 0 : entries.length + 1),
    };
}
