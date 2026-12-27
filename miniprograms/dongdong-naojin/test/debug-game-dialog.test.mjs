import assert from "node:assert/strict";
import { test } from "node:test";
import { GAME_IDS } from "../assets/scripts/data/game-config.ts";
import {
    freeChallengeGridRowY,
    FREE_CHALLENGE_CANCEL_Y,
    validateFreeChallengeLayout,
} from "../assets/scripts/ui/dialog-fit.ts";

test("当前玩法数量下自由挑战对话框布局不重叠不越界", () => {
    // 含 G15/G16 共 16 个玩法，布局必须全部容纳。
    assert.equal(GAME_IDS.length, 16);
    assert.equal(validateFreeChallengeLayout(GAME_IDS.length), true);
});

test("14 个玩法的旧数量布局同样不重叠", () => {
    assert.equal(validateFreeChallengeLayout(14), true);
});

test("网格行 Y 均匀向下排布且末行在取消按钮之上", () => {
    // 8 行（16 玩法）：末行中心 Y 应高于取消按钮中心 Y。
    const lastRow = freeChallengeGridRowY(7);
    assert.ok(lastRow > FREE_CHALLENGE_CANCEL_Y);
});

test("网格按钮与取消按钮保持安全间隙", () => {
    // Y 轴向上：末行按钮底应高于取消按钮顶，二者不重叠。
    const lastRowBottom = freeChallengeGridRowY(7) - 68 / 2;
    const cancelTop = FREE_CHALLENGE_CANCEL_Y + 90 / 2;
    assert.ok(lastRowBottom > cancelTop);
});

test("玩法网格覆盖到 G15 与 G16", () => {
    assert.ok(GAME_IDS.includes("G15"));
    assert.ok(GAME_IDS.includes("G16"));
});
