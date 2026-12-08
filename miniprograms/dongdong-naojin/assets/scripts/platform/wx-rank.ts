import { HISTORY_RANK_KEY, WEEK_RANK_KEY } from "../game/rank-score.ts";
import type { RankPlatform } from "../game/rank-sync.ts";

interface WxKvEntry {
    key: string;
    value: string;
}

interface WxCloudApi {
    init(options: { env: string }): void;
    callFunction(options: {
        name: string;
        data?: object;
    }): Promise<{ result?: unknown }>;
}

interface WxRankApi {
    getUserCloudStorage?: (options: {
        keyList: string[];
        success: (result: { KVDataList: WxKvEntry[] }) => void;
        fail?: (error?: unknown) => void;
    }) => void;
    setUserCloudStorage?: (options: {
        KVDataList: WxKvEntry[];
        success?: () => void;
        fail?: (error?: unknown) => void;
    }) => void;
    cloud?: WxCloudApi;
    getOpenDataContext?: () => { postMessage(data: unknown): void };
}

export type RankMessage =
    | { action: "show-week" }
    | { action: "show-history" }
    | { action: "show-preview" }
    | { action: "record-win" }
    | { action: "loading-rank" }
    | { action: "rank-error" }
    | { action: "refresh-rank" }
    | { action: "loading-history" }
    | { action: "history-error" };

function getWxRankApi(): WxRankApi | null {
    const candidate = (globalThis as { wx?: unknown }).wx;
    return typeof candidate === "object" && candidate !== null
        ? (candidate as WxRankApi)
        : null;
}

/** 主域是否能访问开放数据域（微信小游戏内）。 */
export function hasOpenDataContext(): boolean {
    return typeof getWxRankApi()?.getOpenDataContext === "function";
}

/** 主域向开放数据域发送指令；不可用时返回 false。 */
export function postRankMessage(message: RankMessage): boolean {
    const context = getWxRankApi()?.getOpenDataContext?.();
    if (context === undefined) return false;
    context.postMessage(message);
    return true;
}

function readCloudEnv(): string | undefined {
    const scope = globalThis as {
        GameGlobal?: { dongdongNaiojinCloudEnv?: unknown };
        dongdongNaiojinCloudEnv?: unknown;
    };
    const env =
        scope.GameGlobal?.dongdongNaiojinCloudEnv ??
        scope.dongdongNaiojinCloudEnv;
    return typeof env === "string" && env.length > 0 ? env : undefined;
}

function writeKv(api: WxRankApi, key: string, value: string): Promise<void> {
    return new Promise((resolve, reject) => {
        if (typeof api.setUserCloudStorage !== "function") {
            reject(new Error("wx.setUserCloudStorage is unavailable"));
            return;
        }
        api.setUserCloudStorage({
            KVDataList: [{ key, value }],
            success: () => resolve(),
            fail: (error) =>
                reject(error ?? new Error("setUserCloudStorage failed")),
        });
    });
}

let cloudInitialized = false;

/** 创建微信平台实现；非微信环境返回 null，排行榜降级为纯本地记录。 */
export function createWxRankPlatform(): RankPlatform | null {
    const api = getWxRankApi();
    if (api === null || typeof api.setUserCloudStorage !== "function")
        return null;

    return {
        readWeeklyValue(): Promise<unknown> {
            return new Promise((resolve) => {
                if (typeof api.getUserCloudStorage !== "function") {
                    resolve(undefined);
                    return;
                }
                api.getUserCloudStorage({
                    keyList: [WEEK_RANK_KEY],
                    success: ({ KVDataList }) =>
                        resolve(
                            KVDataList.find(
                                (entry) => entry.key === WEEK_RANK_KEY,
                            )?.value,
                        ),
                    fail: () => resolve(undefined),
                });
            });
        },
        writeWeeklyValue(value: string): Promise<void> {
            return writeKv(api, WEEK_RANK_KEY, value);
        },
        async uploadHistory(delta: number, batchId: string): Promise<number> {
            const env = readCloudEnv();
            const cloud = api.cloud;
            if (env === undefined || cloud === undefined)
                throw new Error("WeChat cloud environment is unavailable");
            if (!cloudInitialized) {
                cloud.init({ env });
                cloudInitialized = true;
            }
            const response = await cloud.callFunction({
                name: "dongdong-rank",
                data: { delta, batchId },
            });
            const total = (response.result as { total?: unknown } | undefined)
                ?.total;
            if (
                typeof total !== "number" ||
                !Number.isSafeInteger(total) ||
                total < delta
            ) {
                throw new Error("Invalid cloud rank total");
            }
            return total;
        },
        writeHistoryValue(value: string): Promise<void> {
            return writeKv(api, HISTORY_RANK_KEY, value);
        },
    };
}
