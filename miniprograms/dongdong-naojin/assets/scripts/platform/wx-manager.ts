export interface WxStorageApi {
    getStorageSync(key: string): unknown;
    setStorageSync(key: string, value: unknown): void;
    removeStorageSync(key: string): void;
}

export function getWxApi(): WxStorageApi | null {
    const candidate = (globalThis as { wx?: WxStorageApi }).wx;
    return typeof candidate === "object" && candidate !== null
        ? candidate
        : null;
}

export function isWxAvailable(): boolean {
    return getWxApi() !== null;
}
