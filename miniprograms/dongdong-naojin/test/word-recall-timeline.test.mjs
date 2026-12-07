import assert from "node:assert/strict";
import { test } from "node:test";
import { buildFlightTimeline } from "../assets/scripts/ui/word-recall-timeline.ts";

test("记忆时长按动物数量平均分配", () => {
    const slots = buildFlightTimeline(3, 8000);
    assert.equal(slots.length, 3);
    slots.forEach((slot, index) => {
        assert.ok(Math.abs(slot.delay - index * (8 / 3)) < 1e-9);
        assert.ok(Math.abs(slot.legDuration - 8 / 6) < 1e-9);
    });
});

test("相邻动物首尾相接，不重叠", () => {
    const slots = buildFlightTimeline(5, 5000);
    for (let index = 1; index < slots.length; index += 1) {
        const previous = slots[index - 1];
        const current = slots[index];
        assert.ok(
            Math.abs(
                previous.delay + previous.legDuration * 2 - current.delay,
            ) < 1e-9,
        );
    }
});

test("最后一只飞出结束时刻等于难度给定的记忆时长", () => {
    [5000, 6000, 8000].forEach((totalMs) => {
        const slots = buildFlightTimeline(4, totalMs);
        const last = slots[slots.length - 1];
        assert.ok(
            Math.abs(last.delay + last.legDuration * 2 - totalMs / 1000) < 1e-9,
        );
    });
});

test("所有动物单程时长一致，保证飞入与飞出节奏统一", () => {
    const slots = buildFlightTimeline(5, 6000);
    const first = slots[0].legDuration;
    slots.forEach((slot) => {
        assert.equal(slot.legDuration, first);
    });
});

test("非法输入返回空时间线", () => {
    assert.deepEqual(buildFlightTimeline(0, 5000), []);
    assert.deepEqual(buildFlightTimeline(-1, 5000), []);
    assert.deepEqual(buildFlightTimeline(3, 0), []);
    assert.deepEqual(buildFlightTimeline(3, -1000), []);
});
