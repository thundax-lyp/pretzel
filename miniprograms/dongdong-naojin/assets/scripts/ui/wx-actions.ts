interface WxShareCard {
    title?: string;
    imageUrl?: string;
    query?: string;
}

interface WxSystemInfo {
    windowWidth?: unknown;
    windowHeight?: unknown;
}

export interface FeedbackButtonRect {
    left: number;
    top: number;
    width: number;
    height: number;
}

export interface FeedbackButtonHandle {
    destroy(): void;
}

interface WxFeedbackButtonStyle extends FeedbackButtonRect {
    backgroundColor?: string;
    borderColor?: string;
    borderWidth?: number;
    borderRadius?: number;
    color?: string;
    textAlign?: "left" | "center" | "right";
    fontSize?: number;
    lineHeight?: number;
}

interface WxOpenApi {
    openFeedback?: (options?: { fail?: () => void }) => void;
    openCustomerServiceConversation?: (options?: {
        sessionFrom?: string;
        fail?: () => void;
    }) => void;
    shareAppMessage?: (options?: {
        title?: string;
        imageUrl?: string;
        query?: string;
        success?: () => void;
        fail?: (error?: unknown) => void;
        complete?: () => void;
    }) => void;
    showShareMenu?: (options?: {
        menus?: string[];
        withShareTicket?: boolean;
    }) => void;
    onShareAppMessage?: (handler: () => WxShareCard) => void;
    showToast?: (options?: {
        title?: string;
        icon?: "none" | "success";
    }) => void;
    getSystemInfoSync?: () => WxSystemInfo;
    createFeedbackButton?: (options: {
        type: "text";
        text?: string;
        style: WxFeedbackButtonStyle;
    }) => FeedbackButtonHandle | null;
}

function getWxApi(): WxOpenApi | null {
    const scope = globalThis as {
        wx?: unknown;
        GameGlobal?: { wx?: unknown };
    };
    const candidate = scope.wx ?? scope.GameGlobal?.wx;
    return typeof candidate === "object" && candidate !== null
        ? (candidate as WxOpenApi)
        : null;
}

export function showHint(message: string): void {
    const api = getWxApi();
    if (typeof api?.showToast === "function") {
        api.showToast({ title: message, icon: "none" });
        return;
    }
    console.warn(message);
}

export function getWindowMetrics(): { width: number; height: number } | null {
    const api = getWxApi();
    if (typeof api?.getSystemInfoSync !== "function") return null;
    try {
        const info = api.getSystemInfoSync();
        const width = Number(info?.windowWidth);
        const height = Number(info?.windowHeight);
        return Number.isFinite(width) &&
            width > 0 &&
            Number.isFinite(height) &&
            height > 0
            ? { width, height }
            : null;
    } catch {
        return null;
    }
}

/**
 * 小游戏没有直接打开反馈页的 API，只能用原生 FeedbackButton。
 * 这里按 Cocos 按钮的屏幕矩形创建原生按钮覆盖在上面。
 */
export function createFeedbackButton(
    rect: FeedbackButtonRect,
    fontSize: number,
): FeedbackButtonHandle | null {
    const api = getWxApi();
    if (typeof api?.createFeedbackButton !== "function") return null;
    try {
        return (
            api.createFeedbackButton({
                type: "text",
                text: "问题反馈",
                style: {
                    ...rect,
                    backgroundColor: "#FAF7F2",
                    borderColor: "#E6D9C9",
                    borderWidth: 2,
                    borderRadius: Math.round(rect.height * 0.24),
                    color: "#1F1F1F",
                    textAlign: "center",
                    fontSize,
                    lineHeight: rect.height,
                },
            }) ?? null
        );
    } catch (error) {
        console.warn("[feedback] createFeedbackButton failed", error);
        return null;
    }
}

/** 注册右上角菜单转发，使菜单卡片与首页分享保持一致。 */
export function enableShareMenu(card: WxShareCard): boolean {
    const api = getWxApi();
    if (api === null) return false;
    api.showShareMenu?.({ menus: ["shareAppMessage"] });
    api.onShareAppMessage?.(() => card);
    return true;
}

export function openFeedback(onFallback: (message: string) => void): void {
    const api = getWxApi();
    if (api?.openFeedback !== undefined) {
        api.openFeedback({ fail: () => onFallback("反馈功能暂时不可用") });
        return;
    }
    onFallback("请在微信中打开后使用");
}

export function openContact(onFallback: (message: string) => void): void {
    const api = getWxApi();
    if (api?.openCustomerServiceConversation !== undefined) {
        api.openCustomerServiceConversation({
            sessionFrom: "settings",
            fail: () => onFallback("客服功能暂时不可用"),
        });
        return;
    }
    onFallback("请在微信中打开后使用");
}

export function shareGame(
    title: string,
    onFallback: (message: string) => void,
    imageUrl?: string,
): void {
    const api = getWxApi();
    if (typeof api?.shareAppMessage !== "function") {
        onFallback("请在微信中分享");
        return;
    }
    const card: WxShareCard =
        imageUrl === undefined ? { title } : { title, imageUrl };
    console.log("[share] invoke", card);
    try {
        api.shareAppMessage({
            ...card,
            fail: (error) => {
                console.warn("[share] fail", error);
                onFallback("分享暂不可用，请稍后再试");
            },
        });
    } catch (error) {
        console.warn("[share] error", error);
        onFallback("分享暂不可用，请稍后再试");
    }
}
