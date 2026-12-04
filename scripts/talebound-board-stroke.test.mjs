import assert from "node:assert/strict";
import test from "node:test";
import { BoardStroke } from "../packages/talebound-solver/board-stroke.ts";

test("fills skipped cells once per stroke and resumes without connecting across the board boundary", () => {
    const rect = { left: 10, top: 20, width: 80, height: 40 };
    const stroke = new BoardStroke(8, 4, 0, true);
    assert.deepEqual(stroke.move(65, 25, rect), [1, 2, 3, 4, 5]);
    assert.deepEqual(stroke.move(15, 25, rect), []);
    assert.deepEqual(stroke.move(5, 10, rect), []);
    assert.deepEqual(stroke.move(15, 55, rect), [24]);
    assert.deepEqual([...stroke.ids], [0, 1, 2, 3, 4, 5, 24]);
});
