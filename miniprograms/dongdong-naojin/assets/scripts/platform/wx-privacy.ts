// 微信小游戏隐私授权：平台要求注册 onNeedPrivacyAuthorization，并在用户确认后调用 resolve 上报。
// 未注册时，开放数据域读取好友关系与写入分数会被 errno 1026 直接拦截。

export interface PrivacyRequester {
    /** 触发本次授权的接口或组件名，例如 getFriendCloudStorage。 */
    readonly referrer: string;
    /** 隐私弹窗已展示，上报曝光事件。 */
    expose(): void;
    /** 用户同意授权。 */
    agree(): void;
    /** 用户拒绝授权。 */
    disagree(): void;
}

type PrivacyEvent = "exposureAuthorization" | "agree" | "disagree";

interface PrivacyResult {
    event: PrivacyEvent;
}

interface WxPrivacyApi {
    onNeedPrivacyAuthorization?: (
        listener: (
            resolve: (result: PrivacyResult) => void,
            info?: { referrer?: string },
        ) => void,
    ) => void;
    requirePrivacyAuthorize?: (options: {
        success?: () => void;
        fail?: (error?: unknown) => void;
    }) => void;
    getPrivacySetting?: (options: {
        success?: (setting: { needAuthorization?: boolean }) => void;
        fail?: () => void;
    }) => void;
    openPrivacyContract?: (options?: {
        success?: () => void;
        fail?: (error?: unknown) => void;
    }) => void;
}

type PrivacyPresenter = (requester: PrivacyRequester) => void;

function getWxApi(): WxPrivacyApi | null {
    const candidate = (globalThis as { wx?: unknown }).wx;
    return typeof candidate === "object" && candidate !== null
        ? (candidate as WxPrivacyApi)
        : null;
}

let presenter: PrivacyPresenter | null = null;
let resolver: ((result: PrivacyResult) => void) | null = null;
let listening = false;

function settle(event: "agree" | "disagree"): void {
    const resolve = resolver;
    resolver = null;
    if (resolve === null) return;
    resolve({ event });
}

function listen(): void {
    if (listening) return;
    const api = getWxApi();
    if (typeof api?.onNeedPrivacyAuthorization !== "function") return;
    listening = true;
    api.onNeedPrivacyAuthorization((resolve, info) => {
        resolver = resolve;
        const requester: PrivacyRequester = {
            referrer: info?.referrer ?? "",
            expose() {
                resolve({ event: "exposureAuthorization" });
            },
            agree() {
                settle("agree");
            },
            disagree() {
                settle("disagree");
            },
        };
        if (presenter === null) {
            // 没有可用界面时直接拒绝，避免隐私接口一直处于 pending 状态。
            console.warn("[privacy] no presenter for", requester.referrer);
            requester.disagree();
            return;
        }
        presenter(requester);
    });
}

/** 注册隐私弹窗展示方；后注册的界面会覆盖前者。 */
export function setPrivacyPresenter(next: PrivacyPresenter): void {
    presenter = next;
    listen();
}

/** 只在当前展示方仍是自己时解除，避免旧页面卸载时清掉新页面的注册。 */
export function clearPrivacyPresenter(next: PrivacyPresenter): void {
    if (presenter === next) presenter = null;
}

/** 打开《用户隐私保护指引》详情。 */
export function openPrivacyContract(): void {
    const api = getWxApi();
    if (typeof api?.openPrivacyContract !== "function") return;
    api.openPrivacyContract({
        fail: (error) => console.warn("[privacy] open contract failed", error),
    });
}

/**
 * 启动时提前完成隐私授权：好友榜写入与读取同属隐私接口，
 * 先取得同意可以避免开放数据域在用户打开榜单前被 errno 1026 拦截。
 */
export function primePrivacyAuthorization(): void {
    const api = getWxApi();
    if (typeof api?.requirePrivacyAuthorize !== "function") return;
    const request = () => {
        api.requirePrivacyAuthorize?.({
            fail: (error) => console.warn("[privacy] prime failed", error),
        });
    };
    if (typeof api.getPrivacySetting !== "function") return;
    api.getPrivacySetting({
        success: (setting) => {
            if (setting?.needAuthorization !== false) request();
        },
        fail: () => undefined,
    });
}
