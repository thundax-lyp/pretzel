import { getBeijingWeekKey, HISTORY_RANK_KEY } from "../game/rank-score.ts";
import {
    parseSelfRank,
    SELF_RANK_KEY,
    type SelfRankKind,
} from "../game/rank-self.ts";
import type { RankPlatform, WeeklyRankSubmission } from "../game/rank-sync.ts";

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
    setUserCloudStorage?: (options: {
        KVDataList: WxKvEntry[];
        success?: () => void;
        fail?: (error?: unknown) => void;
    }) => void;
    getUserCloudStorage?: (options: {
        keyList: string[];
        success?: (result: { KVDataList?: WxKvEntry[] }) => void;
        fail?: (error?: unknown) => void;
    }) => void;
    cloud?: WxCloudApi;
    getOpenDataContext?: () => { postMessage(data: unknown): void };
    requirePrivacyAuthorize?: (options: {
        success?: () => void;
        fail?: (error?: unknown) => void;
    }) => void;
}

export type RankMessage =
    | { action: "show-week" }
    | { action: "show-history" }
    | { action: "show-preview" }
    | ({ action: "sync-week" } & WeeklyRankSubmission)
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

/** 主域是否能访问开放数据域（微信小游戏内，且 game.json 已配置 openDataContext）。 */
export function hasOpenDataContext(): boolean {
    const api = getWxRankApi();
    if (typeof api?.getOpenDataContext !== "function") return false;
    try {
        const context = api.getOpenDataContext();
        return (
            typeof context === "object" &&
            context !== null &&
            typeof context.postMessage === "function"
        );
    } catch {
        // 构建产物未声明 openDataContext 时微信会直接报错，这里按不可用降级。
        return false;
    }
}

/** 主域向开放数据域发送指令；不可用时返回 false。 */
export function postRankMessage(message: RankMessage): boolean {
    const context = getWxRankApi()?.getOpenDataContext?.();
    if (context === undefined) return false;
    context.postMessage(message);
    return true;
}

let privacyGranted = false;
let privacyRequest: Promise<boolean> | null = null;

/**
 * 好友关系数据属于隐私接口，需在 MP 后台声明并取得用户同意后才能读取。
 * 同一运行实例内复用结果，并发调用共用一次授权请求；用户拒绝后可再次调用重试。
 */
export function authorizeRankPrivacy(): Promise<boolean> {
    if (privacyGranted) return Promise.resolve(true);
    const api = getWxRankApi();
    if (typeof api?.requirePrivacyAuthorize !== "function") {
        // 旧基础库没有隐私授权要求，直接放行。
        return Promise.resolve(true);
    }
    if (privacyRequest === null) {
        privacyRequest = new Promise<boolean>((resolve) => {
            api.requirePrivacyAuthorize?.({
                success: () => resolve(true),
                fail: (error) => {
                    console.warn("[rank] privacy authorization failed", error);
                    resolve(false);
                },
            });
        }).then((granted) => {
            privacyGranted = granted;
            privacyRequest = null;
            return granted;
        });
    }
    return privacyRequest;
}

/** 读取开放数据域回写的自己的名次；未获取到或已过期时返回 null。 */
export function readSelfRank(kind: SelfRankKind): Promise<number | null> {
    const api = getWxRankApi();
    if (api === null || typeof api.getUserCloudStorage !== "function") {
        return Promise.resolve(null);
    }
    return new Promise((resolve) => {
        api.getUserCloudStorage?.({
            keyList: [SELF_RANK_KEY],
            success: ({ KVDataList }) => {
                const value = (KVDataList ?? []).find(
                    (entry) => entry.key === SELF_RANK_KEY,
                )?.value;
                resolve(
                    parseSelfRank(value, kind, getBeijingWeekKey(Date.now())),
                );
            },
            fail: () => resolve(null),
        });
    });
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

async function fetchHistoryTotal(
    api: WxRankApi,
    data: object,
    minimum: number,
): Promise<number> {
    const env = readCloudEnv();
    const cloud = api.cloud;
    if (env === undefined || cloud === undefined) {
        throw new Error("WeChat cloud environment is unavailable");
    }
    if (!cloudInitialized) {
        cloud.init({ env });
        cloudInitialized = true;
    }
    const response = await cloud.callFunction({ name: "dongdong-rank", data });
    const total = (response.result as { total?: unknown } | undefined)?.total;
    if (
        typeof total !== "number" ||
        !Number.isSafeInteger(total) ||
        total < minimum
    ) {
        throw new Error("Invalid cloud rank total");
    }
    return total;
}

/** 创建微信平台实现；非微信环境返回 null，排行榜降级为纯本地记录。 */
export function createWxRankPlatform(): RankPlatform | null {
    const api = getWxRankApi();
    if (api === null || typeof api.setUserCloudStorage !== "function")
        return null;

    return {
        submitWeekly(submission) {
            postRankMessage({ action: "sync-week", ...submission });
        },
        uploadHistory(delta, batchId) {
            return fetchHistoryTotal(api, { delta, batchId }, delta);
        },
        readHistoryTotal() {
            return fetchHistoryTotal(api, { action: "read-total" }, 0);
        },
        writeHistoryValue(value: string): Promise<void> {
            return writeKv(api, HISTORY_RANK_KEY, value);
        },
    };
}
