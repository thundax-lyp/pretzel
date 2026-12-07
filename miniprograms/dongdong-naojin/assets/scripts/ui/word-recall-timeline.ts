export interface FlightSlot {
    /** 相对记忆阶段开始的延迟，单位秒 */
    delay: number;
    /** 单程（飞入或飞出）时长，单位秒 */
    legDuration: number;
}

/**
 * 把难度给定的记忆时长平均分给每只动物：
 * 每只动物占用一个等长时段，前一半从右侧飞入目标位置，后一半向左侧飞出可视区；
 * 两段位移对称，最后一只飞出结束的时刻正好等于记忆时长，便于出屏瞬间立即出题。
 */
export function buildFlightTimeline(
    count: number,
    totalMs: number,
): FlightSlot[] {
    if (count <= 0 || totalMs <= 0) return [];
    const slot = totalMs / 1000 / count;
    const legDuration = slot / 2;
    return Array.from({ length: count }, (_, index) => ({
        delay: index * slot,
        legDuration,
    }));
}
