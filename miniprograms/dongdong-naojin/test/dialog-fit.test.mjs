import assert from "node:assert/strict";
import { test } from "node:test";
import {
    computeDialogScale,
    computePageScale,
    DIALOG_PANEL_MARGIN,
    MIN_DIALOG_SCALE,
    PAGE_SIDE_MARGIN,
} from "../assets/scripts/ui/dialog-fit.ts";

test("宽屏保持对话框原始尺寸", () => {
    assert.equal(computeDialogScale(700, 1044, 1071, 1334), 1);
});

test("窄屏按可见宽度缩小对话框并保留边距", () => {
    const visibleWidth = 616.6;
    const scale = computeDialogScale(700, 1044, visibleWidth, 1334);
    assert.ok(scale < 1);
    assert.ok(700 * scale <= visibleWidth - DIALOG_PANEL_MARGIN * 2 + 1e-6);
    assert.ok(
        Math.abs(
            scale -
                (visibleWidth - DIALOG_PANEL_MARGIN * 2) / 700,
        ) < 1e-6,
    );
});

test("高度不足时按可见高度缩小对话框", () => {
    const scale = computeDialogScale(700, 1044, 750, 1000);
    assert.ok(Math.abs(scale - (1000 - DIALOG_PANEL_MARGIN * 2) / 1044) < 1e-6);
});

test("极端小屏不低于最小缩放", () => {
    assert.equal(computeDialogScale(700, 1044, 100, 100), MIN_DIALOG_SCALE);
});

test("非法尺寸回退到原始尺寸", () => {
    assert.equal(computeDialogScale(0, 1044, 616, 1334), 1);
    assert.equal(computeDialogScale(700, 0, 616, 1334), 1);
    assert.equal(computeDialogScale(700, 1044, 0, 1334), 1);
    assert.equal(computeDialogScale(700, 1044, 616, 0), 1);
});

test("宽屏玩法页面保持原始尺寸", () => {
    assert.equal(computePageScale(662, 750), 1);
    assert.equal(computePageScale(662, 1071), 1);
});

test("窄屏玩法页面按可见宽度收缩内容区并保留边距", () => {
    const visibleWidth = 616.6;
    const scale = computePageScale(662, visibleWidth);
    assert.ok(scale < 1);
    assert.ok(662 * scale <= visibleWidth - PAGE_SIDE_MARGIN * 2 + 1e-6);
    assert.ok(
        Math.abs(
            scale - (visibleWidth - PAGE_SIDE_MARGIN * 2) / 662,
        ) < 1e-6,
    );
});

test("玩法页面非法尺寸回退到原始尺寸", () => {
    assert.equal(computePageScale(0, 616), 1);
    assert.equal(computePageScale(662, 0), 1);
    assert.equal(computePageScale(662, PAGE_SIDE_MARGIN * 2), 1);
});
