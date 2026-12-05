interface WxOpenApi {
    openFeedback?: (options?: { fail?: () => void }) => void;
    openCustomerServiceConversation?: (options?: {
        sessionFrom?: string;
        fail?: () => void;
    }) => void;
    shareAppMessage?: (options?: { title?: string }) => void;
}

function getWxApi(): WxOpenApi | null {
    const candidate = (globalThis as { wx?: unknown }).wx;
    return typeof candidate === "object" && candidate !== null
        ? (candidate as WxOpenApi)
        : null;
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
): void {
    const api = getWxApi();
    if (typeof api?.shareAppMessage === "function") {
        api.shareAppMessage({ title });
        return;
    }
    onFallback("请在微信中分享");
}
