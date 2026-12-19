import { HISTORY_RANK_KEY } from "../game/rank-score.ts";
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

interface WxPrivacySetting {
    needAuthorization?: boolean;
}

interface WxRankApi {
    setUserCloudStorage?: (options: {
        KVDataList: WxKvEntry[];
        success?: () => void;
        fail?: (error?: unknown) => void;
    }) => void;
    cloud?: WxCloudApi;
    getOpenDataContext?: () => { postMessage(data: unknown): void };
    requirePrivacyAuthorize?: (options: {
        success?: () => void;
        fail?: (error?: unknown) => void;
    }) => void;
    getPrivacySetting?: (options: {
        success?: (setting: WxPrivacySetting) => void;
        fail?: () => void;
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
    | { action: "history-error" }
    | { action: "rank-page"; delta: 1 | -1 };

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
 * 读取隐私设置：true 表示仍需用户同意，false 表示已同意，null 表示当前环境读不到。
 */
function readNeedAuthorization(api: WxRankApi): Promise<boolean | null> {
    return new Promise((resolve) => {
        if (typeof api.getPrivacySetting !== "function") {
            resolve(null);
            return;
        }
        try {
            api.getPrivacySetting({
                success: (setting) =>
                    resolve(
                        typeof setting?.needAuthorization === "boolean"
                            ? setting.needAuthorization
                            : null,
                    ),
                fail: () => resolve(null),
            });
        } catch {
            resolve(null);
        }
    });
}

export interface RankPrivacyState {
    openDataAvailable: boolean;
    canPrompt: boolean;
    canReadSetting: boolean;
    needAuthorization: boolean | null;
}

/** 读取唤起授权弹窗所需的前置条件，供界面与排错使用。 */
export async function inspectRankPrivacy(): Promise<RankPrivacyState> {
    const api = getWxRankApi();
    return {
        openDataAvailable: hasOpenDataContext(),
        canPrompt: typeof api?.requirePrivacyAuthorize === "function",
        canReadSetting: typeof api?.getPrivacySetting === "function",
        needAuthorization:
            api === null ? null : await readNeedAuthorization(api),
    };
}

/**
 * 好友关系数据属于隐私接口，需在 MP 后台声明并取得用户同意后才能读取。
 * 先读隐私设置：已同意直接放行；仍需要授权时自动唤起微信隐私弹窗（调用来自用户点击排行榜的同一事件），
 * 不依赖界面按钮；无法唤起时返回 false，由上层展示「去授权」按钮兜底。
 * 同一运行实例内复用成功结果，并发调用共用一次授权请求；失败后可再次调用重试。
 */
export function authorizeRankPrivacy(): Promise<boolean> {
    if (privacyGranted) return Promise.resolve(true);
    const api = getWxRankApi();
    if (api === null) return Promise.resolve(true);
    if (privacyRequest !== null) return privacyRequest;
    privacyRequest = (async () => {
        const need = await readNeedAuthorization(api);
        if (need === false) {
            privacyGranted = true;
            return true;
        }
        if (typeof api.requirePrivacyAuthorize !== "function") {
            // 当前环境没有授权接口，无法自动唤起，交给上层按钮提示。
            return need !== true;
        }
        const granted = await new Promise<boolean>((resolve) => {
            api.requirePrivacyAuthorize?.({
                success: () => {
                    // 授权成功后不再用隐私设置二次拦截：部分机型设置状态有延迟，
                    // 二次校验会把已授权用户误判为未授权，导致好友榜整块不渲染。
                    // 若设置仍显示需要授权，交给开放数据域读取失败时暴露真实错误码。
                    void readNeedAuthorization(api).then((next) => {
                        if (next === true) {
                            console.warn(
                                "[rank] privacy setting still needs consent after authorization",
                            );
                        }
                        resolve(true);
                    });
                },
                fail: (error) => {
                    console.warn("[rank] privacy authorization failed", error);
                    resolve(false);
                },
            });
        });
        privacyGranted = granted;
        return granted;
    })().finally(() => {
        privacyRequest = null;
    });
    return privacyRequest;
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
