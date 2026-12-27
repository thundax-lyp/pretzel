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

// 自由挑战对话框（DebugGameDialog）布局常量：纯数值，供布局校验与 UI 共用。
export const FREE_CHALLENGE_PANEL_HEIGHT = 1200;
export const FREE_CHALLENGE_PANEL_CENTER_Y = 0;
export const FREE_CHALLENGE_GRID_TOP_Y = 320;
export const FREE_CHALLENGE_GRID_ROW_STEP = 78;
export const FREE_CHALLENGE_GRID_BTN_H = 68;
export const FREE_CHALLENGE_CANCEL_Y = -380;
export const FREE_CHALLENGE_CANCEL_H = 90;

/** 计算自由挑战对话框某行网格按钮中心 Y。 */
export function freeChallengeGridRowY(row: number): number {
    return FREE_CHALLENGE_GRID_TOP_Y - row * FREE_CHALLENGE_GRID_ROW_STEP;
}

/**
 * 校验自由挑战对话框布局：
 * 1) 网格顶行不越出面板顶部；
 * 2) 末行网格按钮不与取消按钮重叠；
 * 3) 取消按钮不越出面板底部。
 */
export function validateFreeChallengeLayout(gameCount: number): boolean {
    const panelTop =
        FREE_CHALLENGE_PANEL_CENTER_Y + FREE_CHALLENGE_PANEL_HEIGHT / 2;
    const panelBottom =
        FREE_CHALLENGE_PANEL_CENTER_Y - FREE_CHALLENGE_PANEL_HEIGHT / 2;
    const rows = Math.max(1, Math.ceil(gameCount / 2));
    const topBtnTop = freeChallengeGridRowY(0) + FREE_CHALLENGE_GRID_BTN_H / 2;
    if (topBtnTop > panelTop) return false;
    const lastRowBottom =
        freeChallengeGridRowY(rows - 1) - FREE_CHALLENGE_GRID_BTN_H / 2;
    const cancelTop = FREE_CHALLENGE_CANCEL_Y + FREE_CHALLENGE_CANCEL_H / 2;
    // Y 轴向上：末行按钮底高于取消按钮顶才不重叠（lastRowBottom > cancelTop）。
    if (lastRowBottom <= cancelTop) return false;
    const cancelBottom = FREE_CHALLENGE_CANCEL_Y - FREE_CHALLENGE_CANCEL_H / 2;
    if (cancelBottom < panelBottom) return false;
    return true;
}
