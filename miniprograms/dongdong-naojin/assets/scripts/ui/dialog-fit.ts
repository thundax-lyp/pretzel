export const DIALOG_PANEL_MARGIN = 24;
export const MIN_DIALOG_SCALE = 0.5;
export const PAGE_SIDE_MARGIN = 24;
export const PAGE_CONTENT_WIDTH = 662;

/**
 * 横向整体适配：设计分辨率使用 FIXED_HEIGHT，竖向始终完整，
 * 只需按可见宽度等比收缩指定宽度的内容区，避免窄屏手机左右溢出。
 */
export function computePageScale(
    designWidth: number,
    visibleWidth: number,
): number {
    if (designWidth <= 0 || visibleWidth <= 0) return 1;
    const usableWidth = visibleWidth - PAGE_SIDE_MARGIN * 2;
    if (usableWidth <= 0) return 1;
    return Math.min(1, usableWidth / designWidth);
}

export function computeDialogScale(
    width: number,
    height: number,
    visibleWidth: number,
    visibleHeight: number,
): number {
    if (width <= 0 || height <= 0 || visibleWidth <= 0 || visibleHeight <= 0) {
        return 1;
    }
    const scale = Math.min(
        (visibleWidth - DIALOG_PANEL_MARGIN * 2) / width,
        (visibleHeight - DIALOG_PANEL_MARGIN * 2) / height,
        1,
    );
    return Math.max(MIN_DIALOG_SCALE, scale);
}
