/** 倒计时文案与警示判定，供页面计时行统一使用。 */

/** 向上取整到秒，避免 119.2 秒时显示成 119 秒。 */
export function formatTimerSeconds(remainingMs: number): string {
    const seconds = Math.ceil(Math.max(0, remainingMs) / 1000);
    return `${seconds} 秒`;
}

/** 仅在剩余时间处于 (0, warnMs] 区间时告警；已结束或未进入区间都不告警。 */
export function isTimerUrgent(remainingMs: number, warnMs: number): boolean {
    if (warnMs <= 0) return false;
    const safeMs = Math.max(0, remainingMs);
    return safeMs > 0 && safeMs <= warnMs;
}
