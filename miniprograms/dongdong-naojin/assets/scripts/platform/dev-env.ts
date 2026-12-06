interface WxAccountInfo {
    miniProgram?: { envVersion?: string };
}

interface WxAccountApi {
    getAccountInfoSync?: () => WxAccountInfo;
}

/**
 * 读取微信运行时的环境版本号。
 * 非微信环境（Web 预览 / Web 构建）或接口不可用时返回 null。
 */
export function readWxEnvVersion(): string | null {
    const wx = (globalThis as { wx?: WxAccountApi }).wx;
    if (typeof wx?.getAccountInfoSync !== "function") return null;
    try {
        return wx.getAccountInfoSync()?.miniProgram?.envVersion ?? null;
    } catch {
        return null;
    }
}

/**
 * 纯函数：根据微信环境版本号判断是否为开发环境。
 * - release → 生产环境，隐藏调试入口；
 * - develop / trial → 开发/体验版，显示调试入口；
 * - null（非微信 Web 环境或取不到版本号）→ 视为开发测试环境。
 */
export function classifyEnvironment(envVersion: string | null): boolean {
    if (envVersion === "release") return false;
    if (envVersion === "develop" || envVersion === "trial") return true;
    return true;
}

/** 仅在开发/体验环境或非微信 Web 环境返回 true，用于控制调试入口可见性。 */
export function isDevEnvironment(): boolean {
    return classifyEnvironment(readWxEnvVersion());
}
