import { StorageManager } from "../core/storage-manager.ts";
import { createWxRankPlatform } from "../platform/wx-rank.ts";
import {
    addWeeklyScore,
    formatRankKv,
    normalizeWeekly,
    weeklyScoreFromKv,
    type WeeklyRankState,
} from "./rank-score.ts";

export const WEEK_STATE_KEY = "dongdong-naojin/week-score";
export const TOTAL_SCORE_KEY = "dongdong-naojin/total-score";
export const PENDING_SCORE_KEY = "dongdong-naojin/rank-pending";

interface HistoryBatch {
    id: string;
    delta: number;
}

interface HistoryState {
    confirmed: number;
    pending: number;
    batch?: HistoryBatch;
    publishTotal?: number;
}

export interface RankPlatform {
    /** 读取微信 KV 中当前账号的周榜值（mgrank）。 */
    readWeeklyValue(): Promise<unknown>;
    /** 写入微信 KV 周榜值（mgrank）。 */
    writeWeeklyValue(value: string): Promise<void>;
    /** 将本地累计增量提交到云函数，返回服务端累计总分。 */
    uploadHistory(delta: number, batchId: string): Promise<number>;
    /** 将服务端累计总分写回微信 KV 历史榜值（mgrank_total）。 */
    writeHistoryValue(value: string): Promise<void>;
}

/**
 * 好友排行榜数据同步：
 * - 周榜：每局胜利立即把本局分数累加到本周分数并提交 mgrank；
 * - 历史榜：本局分数同时累加到本地待上传队列，重新打开小游戏时上传，
 *   服务端累加成功后清空已上传部分。
 * 所有失败都只保留本地数据，不阻塞游戏流程。
 */
export class RankSync {
    private readonly storage: StorageManager;
    private readonly platform: RankPlatform | null;
    private flushing: Promise<void> | null = null;

    constructor(storage?: StorageManager, platform?: RankPlatform | null) {
        this.storage = storage ?? new StorageManager();
        this.platform =
            platform === undefined ? createWxRankPlatform() : platform;
    }

    /** 每局胜利后调用：本地累加并提交周榜。返回的 Promise 仅用于测试等待。 */
    recordLevelWin(score: number, nowMs = Date.now()): Promise<void> {
        if (!Number.isFinite(score) || score <= 0) return Promise.resolve();
        const gained = Math.floor(score);
        const weekly = addWeeklyScore(
            this.storage.get<unknown>(WEEK_STATE_KEY, null),
            gained,
            nowMs,
        );
        this.storage.set(WEEK_STATE_KEY, weekly);
        const history = this.readHistory();
        this.storage.set(PENDING_SCORE_KEY, {
            ...history,
            pending: history.pending + gained,
        });
        return this.submitWeekly(weekly, nowMs);
    }

    /** 重新打开小游戏时调用：上传历史榜待同步队列。 */
    flushHistory(nowMs = Date.now()): Promise<void> {
        if (this.flushing !== null) return this.flushing;
        const platform = this.platform;
        const { pending, publishTotal } = this.readHistory();
        if (
            platform === null ||
            (pending === 0 && publishTotal === undefined)
        ) {
            return Promise.resolve();
        }
        this.flushing = this.uploadPending(platform, nowMs).finally(() => {
            this.flushing = null;
        });
        return this.flushing;
    }

    /** 当前自然周的本地累计分数（跨周自动归零）。 */
    getWeeklyScore(nowMs = Date.now()): number {
        return normalizeWeekly(
            this.storage.get<unknown>(WEEK_STATE_KEY, null),
            nowMs,
        ).score;
    }

    /** 本地历史累计总分（含尚未上传的部分）。 */
    getTotalScore(): number {
        const history = this.readHistory();
        return history.confirmed + history.pending;
    }

    /** 尚未上传的历史累计分数。 */
    getPendingScore(): number {
        return this.readHistory().pending;
    }

    private async submitWeekly(
        local: WeeklyRankState,
        nowMs: number,
    ): Promise<void> {
        const platform = this.platform;
        if (platform === null) return;
        try {
            const remote = weeklyScoreFromKv(
                await platform.readWeeklyValue(),
                nowMs,
            );
            // 本地已包含本局得分；若本机此前提交失败，本地会更大，取较大值避免丢分。
            const score = Math.max(remote, local.score);
            await platform.writeWeeklyValue(formatRankKv(score, nowMs));
        } catch {
            // 弱后台：保留本地累计，下次胜利继续提交。
        }
    }

    private async uploadPending(
        platform: RankPlatform,
        nowMs: number,
    ): Promise<void> {
        const history = this.readHistory();
        if (history.pending > 0) {
            const batch = history.batch ?? {
                id: [
                    Date.now().toString(36),
                    ...Array.from({ length: 4 }, () =>
                        Math.random().toString(36).slice(2).padEnd(10, "0"),
                    ),
                ].join("-"),
                delta: history.pending,
            };
            try {
                this.storage.set(PENDING_SCORE_KEY, { ...history, batch });
                const total = await platform.uploadHistory(
                    batch.delta,
                    batch.id,
                );
                const current = this.readHistory();
                this.storage.set(PENDING_SCORE_KEY, {
                    confirmed: total,
                    pending: current.pending - batch.delta,
                    publishTotal: total,
                });
            } catch {
                // 保留批次，下次沿用同一 ID 重试。
            }
        }

        const { publishTotal } = this.readHistory();
        if (publishTotal === undefined) return;
        try {
            await platform.writeHistoryValue(formatRankKv(publishTotal, nowMs));
            const { publishTotal: published, ...current } = this.readHistory();
            if (published === publishTotal) {
                this.storage.set(PENDING_SCORE_KEY, current);
            }
        } catch {
            // 云端累计已经确认，下次只需重试发布。
        }
    }

    private readHistory(): HistoryState {
        const saved = this.storage.get<HistoryState | number>(
            PENDING_SCORE_KEY,
            0,
        );
        if (typeof saved === "object") return saved;
        const pending = this.nonNegativeScore(saved);
        const total = this.nonNegativeScore(
            this.storage.get(TOTAL_SCORE_KEY, 0),
        );
        return { confirmed: Math.max(0, total - pending), pending };
    }

    private nonNegativeScore(value: unknown): number {
        return typeof value === "number" && Number.isFinite(value) && value > 0
            ? Math.floor(value)
            : 0;
    }
}

let defaultRankSync: RankSync | undefined;

export function getRankSync(): RankSync {
    return (defaultRankSync ??= new RankSync());
}
