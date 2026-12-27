import { WECHAT } from "cc/env";
import { recordShareClick, startShareTracking } from "./share-tracking";
import { hasCloudEnvironment } from "./cloud-health";

type RankAction =
    | "show-week"
    | "show-history"
    | "show-preview"
    | "loading-history"
    | "history-error"
    | "sync-history"
    | "record-win"
    | "scroll-rank"
    | "loading-rank"
    | "rank-error"
    | "refresh-rank"
    | "rank-pointer";

interface ShareCard {
    title: string;
    imageUrlId?: string;
    imageUrl?: string;
    query?: string;
}

interface RewardedVideo {
    show(): Promise<void>;
    load(): Promise<void>;
    onClose(callback: (result?: { isEnded?: boolean }) => void): void;
    onError(callback: () => void): void;
    destroy(): void;
}
declare const GameGlobal: {
    flipZooRewardedAds?: {
        shortId?: string;
        longId?: string;
        shortWeight: number;
        longWeight: number;
    };
    flipZooShareCard?: ShareCard;
};
declare const wx: {
    getAccountInfoSync?: () => { miniProgram?: { version?: string } };
    shareAppMessage?: (card: ShareCard) => void;
    showShareMenu?: (options: { menus: string[] }) => void;
    hideShareMenu?: (options: { menus: string[] }) => void;
    onShareAppMessage?: (handler: () => ShareCard) => void;
    offShareAppMessage?: (handler: () => ShareCard) => void;
    createRewardedVideoAd?: (options: {
        adUnitId: string;
        multiton: boolean;
    }) => RewardedVideo;
    showModal?: (options: {
        title: string;
        content: string;
        confirmText: string;
        cancelText: string;
        success: (result: { confirm: boolean }) => void;
    }) => void;
    setClipboardData?: (options: { data: string }) => void;
    showToast?: (options: { title: string; icon: "none" }) => void;
    openCustomerServiceConversation?: (options: { fail: () => void }) => void;
    getWindowInfo?: () => {
        windowWidth: number;
        windowHeight: number;
        safeArea?: { top: number; bottom: number };
    };
    getMenuButtonBoundingClientRect?: () => { top?: number; bottom: number };
    createFeedbackButton?: (options: {
        type: "text";
        text: string;
        style: {
            left: number;
            top: number;
            width: number;
            height: number;
            backgroundColor: string;
            color: string;
        };
    }) => { show(): void; destroy(): void; onTap?(callback: () => void): void };
    getOpenDataContext?: () => {
        postMessage(data: {
            action: RankAction;
            rows?: number;
            total?: number;
            x?: number;
            y?: number;
        }): void;
    };
};

export function releaseVersion(): string | undefined {
    if (!WECHAT) return undefined;
    try {
        return (
            wx.getAccountInfoSync?.()?.miniProgram?.version?.trim() || undefined
        );
    } catch {
        return undefined;
    }
}

let stopShareTracking: (() => void) | undefined;

export function trackedShareCard(): ShareCard {
    const card = GameGlobal.flipZooShareCard ?? { title: "两只眼睛几条腿" };
    if (!hasCloudEnvironment()) return card;
    return {
        ...card,
        query: [card.query, recordShareClick()].filter(Boolean).join("&"),
    };
}

export function enableShareMenu(handler: () => ShareCard): void {
    if (!WECHAT) return;
    stopShareTracking?.();
    wx.hideShareMenu?.({ menus: ["shareAppMessage", "shareTimeline"] });
    const enable = () => {
        wx.onShareAppMessage?.(handler);
        wx.showShareMenu?.({ menus: ["shareAppMessage"] });
    };
    stopShareTracking = undefined;
    if (hasCloudEnvironment()) stopShareTracking = startShareTracking(enable);
    else enable();
}

export function disableShareMenu(handler: () => ShareCard): void {
    if (!WECHAT) return;
    stopShareTracking?.();
    stopShareTracking = undefined;
    wx.offShareAppMessage?.(handler);
}

export function openShare(): "opened" | "unsupported" | "failed" {
    if (!WECHAT) return "unsupported";
    try {
        const card = trackedShareCard();
        if (!wx.shareAppMessage) return "unsupported";
        wx.shareAppMessage(card);
        return "opened";
    } catch {
        return "failed";
    }
}

function selectRewardedAd(): string | undefined {
    const ads = GameGlobal.flipZooRewardedAds;
    if (!ads) return undefined;
    const short = ads.shortId ? ads.shortWeight : 0;
    const long = ads.longId ? ads.longWeight : 0;
    if (!short) return long ? ads.longId : undefined;
    if (!long) return ads.shortId;
    return Math.random() < short / (short + long) ? ads.shortId : ads.longId;
}

export function watchRewardedVideo(
    done: (status: "completed" | "skipped" | "failed") => void,
): () => void {
    let ad: RewardedVideo | undefined;
    let active = true;
    const finish = (status?: Parameters<typeof done>[0]) => {
        if (!active) return;
        active = false;
        try {
            ad?.destroy();
        } finally {
            if (status) done(status);
        }
    };
    const fail = () => finish("failed");
    const play = async () => {
        const adUnitId = WECHAT && selectRewardedAd();
        if (!adUnitId || !wx.createRewardedVideoAd) return fail();
        ad = wx.createRewardedVideoAd({ adUnitId, multiton: true });
        ad.onClose((result) =>
            finish(result?.isEnded === true ? "completed" : "skipped"),
        );
        ad.onError(fail);
        try {
            await ad.show();
        } catch {
            if (!active) return;
            await ad.load();
            if (active) await ad.show();
        }
    };
    void play().catch(fail);
    return () => finish();
}

export function openCustomerService(onFailure: () => void): boolean {
    if (!WECHAT || !wx.openCustomerServiceConversation) return false;
    wx.openCustomerServiceConversation({ fail: onFailure });
    return true;
}

export function showToast(message: string): void {
    if (WECHAT) wx.showToast?.({ title: message, icon: "none" });
}

export function windowInfo() {
    return WECHAT ? wx.getWindowInfo?.() : undefined;
}

export function menuButtonRect() {
    return WECHAT ? wx.getMenuButtonBoundingClientRect?.() : undefined;
}

export function supportsFeedback(): boolean {
    return WECHAT && !!wx.createFeedbackButton;
}

export function createFeedbackButton(
    bounds: { left: number; top: number; width: number; height: number },
    onTap: () => void,
): { destroy(): void } | undefined {
    if (!WECHAT) return undefined;
    let button;
    try {
        button = wx.createFeedbackButton?.({
            type: "text",
            text: "",
            style: {
                ...bounds,
                backgroundColor: "rgba(0,0,0,0)",
                color: "#FFFFFF",
            },
        });
        button?.onTap?.(onTap);
        button?.show();
        return button;
    } catch {
        button?.destroy();
        return undefined;
    }
}

export function hasOpenDataContext(): boolean {
    return WECHAT && !!wx.getOpenDataContext?.();
}

export function postRankingPointer(x: number, y: number): void {
    if (WECHAT)
        wx.getOpenDataContext?.().postMessage({ action: "rank-pointer", x, y });
}

export function postRankMessage(
    action: RankAction,
    rows?: number,
    total?: number,
): boolean {
    const context = WECHAT ? wx.getOpenDataContext?.() : undefined;
    if (!context) return false;
    context.postMessage({ action, rows, total });
    return true;
}

export function showGiftDiagnostic(content: string): void {
    if (!WECHAT) return;
    const data = `版本：${releaseVersion() ?? "开发版"}\n${content}`;
    wx.showModal?.({
        title: "兑换诊断",
        content: data,
        confirmText: "复制信息",
        cancelText: "关闭",
        success: ({ confirm }) => {
            if (confirm) wx.setClipboardData?.({ data });
        },
    });
}
