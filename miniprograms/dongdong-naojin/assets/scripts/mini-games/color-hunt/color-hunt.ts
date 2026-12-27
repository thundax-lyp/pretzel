/**
 * G16 选出不同的色块 —— 纯逻辑层（颜色与布局）。
 *
 * 盘面为 N×N 圆角色块网格，绝大多数为同一基准色，K 块为「不同色」（细微色差）。
 * 本模块负责基准色选取、色差偏移与目标块位置布局，不含 Cocos / 平台依赖。
 * 注意：本玩法为非诊断性娱乐玩法，界面文案不得出现「色盲/色弱/色觉异常」等医学表述。
 */

export interface ColorHuntPalette {
    /** 普通块基准色（十六进制，如 #C9A227）。 */
    baseHex: string;
    /** 不同色块色（在基准色上做细微偏移）。 */
    oddHex: string;
}

export interface ColorHuntLayout {
    /** 网格边长（N，盘面为 N×N）。 */
    gridSize: number;
    /** 目标「不同色」块数量 K。 */
    targetCount: number;
    /** 目标块在扁平网格中的下标集合（长度 = targetCount）。 */
    targetIndices: number[];
    palette: ColorHuntPalette;
}

/** 6 种可选基准色相（HSL），随机取一种。 */
const BASE_HUES: Array<{ h: number; s: number; l: number }> = [
    { h: 0, s: 0.62, l: 0.58 }, // 红
    { h: 28, s: 0.66, l: 0.56 }, // 橙
    { h: 48, s: 0.68, l: 0.52 }, // 黄
    { h: 130, s: 0.5, l: 0.46 }, // 绿
    { h: 210, s: 0.55, l: 0.55 }, // 蓝
    { h: 275, s: 0.5, l: 0.58 }, // 紫
];

/**
 * 不同块相对基准色的偏移强度（ΔE 粗分级）：难度越高偏移越小。
 * 以 HSL 的明度/饱和度/色相偏移幅度表示，L1 最明显、L5 最细微。
 */
const ODD_SHIFT_BY_LEVEL: Record<number, { dh: number; ds: number; dl: number }> =
    {
        1: { dh: 18, ds: 0.2, dl: 0.14 },
        2: { dh: 14, ds: 0.15, dl: 0.11 },
        3: { dh: 10, ds: 0.11, dl: 0.085 },
        4: { dh: 7, ds: 0.08, dl: 0.06 },
        5: { dh: 5, ds: 0.055, dl: 0.04 },
    };

/** HSL 转 RGB（返回 0～255 整数）。h:0~360, s/l:0~1。 */
export function hslToRgb(
    h: number,
    s: number,
    l: number,
): { r: number; g: number; b: number } {
    const hue = (((h % 360) + 360) % 360) / 360;
    const chroma = (1 - Math.abs(2 * l - 1)) * s;
    const x = chroma * (1 - Math.abs(((hue * 6) % 2) - 1));
    const m = l - chroma / 2;
    let r1 = 0;
    let g1 = 0;
    let b1 = 0;
    const sector = Math.floor(hue * 6) % 6;
    if (sector === 0) {
        r1 = chroma;
        g1 = x;
    } else if (sector === 1) {
        r1 = x;
        g1 = chroma;
    } else if (sector === 2) {
        g1 = chroma;
        b1 = x;
    } else if (sector === 3) {
        g1 = x;
        b1 = chroma;
    } else if (sector === 4) {
        r1 = x;
        b1 = chroma;
    } else {
        r1 = chroma;
        b1 = x;
    }
    return {
        r: Math.round((r1 + m) * 255),
        g: Math.round((g1 + m) * 255),
        b: Math.round((b1 + m) * 255),
    };
}

function toHex(rgb: { r: number; g: number; b: number }): string {
    const to2 = (value: number): string =>
        Math.max(0, Math.min(255, value)).toString(16).padStart(2, "0");
    return `#${to2(rgb.r)}${to2(rgb.g)}${to2(rgb.b)}`.toUpperCase();
}

/** 生成 targetCount 个互不重复的随机目标下标（0..total-1）。 */
function pickTargetIndices(
    total: number,
    targetCount: number,
    random: () => number,
): number[] {
    const pool = Array.from({ length: total }, (_, index) => index);
    for (let index = pool.length - 1; index > 0; index -= 1) {
        const target = Math.floor(random() * (index + 1));
        const swap = pool[index];
        pool[index] = pool[target];
        pool[target] = swap;
    }
    return pool.slice(0, Math.min(targetCount, total)).sort((a, b) => a - b);
}

/**
 * 生成一局网格布局与配色。
 * @param gridSize 网格边长 N
 * @param targetCount 目标块数量 K
 * @param level 难度等级 1～5（控制色差偏移）
 * @param random 随机源（可注入用于测试复现）
 */
export function buildColorHuntLayout(
    gridSize: number,
    targetCount: number,
    level: number,
    random: () => number = Math.random,
): ColorHuntLayout {
    const n = Math.max(2, Math.floor(gridSize));
    const total = n * n;
    const k = Math.max(1, Math.min(total, Math.floor(targetCount)));
    const base = BASE_HUES[Math.floor(random() * BASE_HUES.length)];
    const shift = ODD_SHIFT_BY_LEVEL[level] ?? ODD_SHIFT_BY_LEVEL[5];
    const odd = {
        h: base.h + shift.dh,
        s: Math.min(1, base.s + shift.ds),
        l: Math.min(1, Math.max(0, base.l + shift.dl)),
    };
    return {
        gridSize: n,
        targetCount: k,
        targetIndices: pickTargetIndices(total, k, random),
        palette: {
            baseHex: toHex(hslToRgb(base.h, base.s, base.l)),
            oddHex: toHex(hslToRgb(odd.h, odd.s, odd.l)),
        },
    };
}
