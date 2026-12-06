import { Color, Graphics } from "cc";

export function drawBulbIcon(g: Graphics, size: number, color: Color): void {
    const f = size / 112;
    g.strokeColor = color;
    g.lineWidth = size * 0.075;
    g.lineCap = Graphics.LineCap.ROUND;
    g.circle(0, 1.7 * f, 27 * f);
    g.stroke();
    g.moveTo(-11 * f, -17.1 * f);
    g.lineTo(11 * f, -17.1 * f);
    g.moveTo(-7.7 * f, -29.1 * f);
    g.lineTo(7.7 * f, -29.1 * f);
    g.moveTo(0, 41.1 * f);
    g.lineTo(0, 33.4 * f);
    g.moveTo(-29.1 * f, 25.7 * f);
    g.lineTo(-23.1 * f, 19.7 * f);
    g.moveTo(29.1 * f, 25.7 * f);
    g.lineTo(23.1 * f, 19.7 * f);
    g.stroke();
}

export function drawGearIcon(g: Graphics, size: number, color: Color): void {
    const f = size / 48;
    g.strokeColor = color;
    g.lineCap = Graphics.LineCap.ROUND;
    g.lineWidth = 4.5 * f;
    g.circle(0, 0, 9 * f);
    g.stroke();
    g.lineWidth = 7 * f;
    const radius = 17 * f;
    const teeth = 10;
    const halfDash = 0.1;
    for (let i = 0; i < teeth; i++) {
        const mid = (i * Math.PI * 2) / teeth;
        g.moveTo(
            Math.cos(mid - halfDash) * radius,
            Math.sin(mid - halfDash) * radius,
        );
        g.arc(0, 0, radius, mid - halfDash, mid + halfDash, false);
    }
    g.stroke();
}

export function drawShareIcon(g: Graphics, size: number, color: Color): void {
    const f = size / 48;
    g.strokeColor = color;
    g.lineWidth = 6 * f;
    g.lineCap = Graphics.LineCap.ROUND;
    g.moveTo(0, 14.2 * f);
    g.lineTo(0, -1.6 * f);
    g.moveTo(-6.3 * f, 7.9 * f);
    g.lineTo(0, 14.2 * f);
    g.lineTo(6.3 * f, 7.9 * f);
    g.moveTo(-11 * f, -0.8 * f);
    g.lineTo(-11 * f, -11.1 * f);
    g.lineTo(11 * f, -11.1 * f);
    g.lineTo(11 * f, -0.8 * f);
    g.stroke();
}

export function drawRankingIcon(g: Graphics, size: number, color: Color): void {
    const f = size / 48;
    g.fillColor = color;
    g.rect(-13.4 * f, -12.6 * f, 7.1 * f, 11 * f);
    g.rect(-3.6 * f, -12.6 * f, 7.1 * f, 20.5 * f);
    g.rect(6.3 * f, -12.6 * f, 7.1 * f, 15.7 * f);
    g.fill();
}

const TROPHY_BG = new Color().fromHEX("#FFF4E8");
const TROPHY_RING = new Color().fromHEX("#FFD9B0");
const TROPHY_FILL = new Color().fromHEX("#FF7A00");
const PURE_WHITE = new Color().fromHEX("#FFFFFF");

export function drawTrophy(g: Graphics, radius: number): void {
    const f = radius / 112;
    g.fillColor = TROPHY_BG;
    g.circle(0, 0, radius);
    g.fill();
    g.strokeColor = TROPHY_RING;
    g.lineWidth = 3;
    g.circle(0, 0, radius);
    g.stroke();

    g.fillColor = TROPHY_RING;
    const dots: [number, number, number][] = [
        [-75, 64, 5],
        [77, -48, 6],
        [71, 78, 4],
    ];
    dots.forEach(([x, y, r]) => g.circle(x * f, y * f, r * f));
    g.fill();

    g.fillColor = TROPHY_FILL;
    g.roundRect(-46 * f, 18 * f, 92 * f, 30 * f, 15 * f);
    g.fill();

    g.strokeColor = TROPHY_FILL;
    g.lineWidth = 7 * f;
    g.lineCap = Graphics.LineCap.ROUND;
    g.moveTo(-46 * f, 46 * f);
    g.arc(-46 * f, 24 * f, 22 * f, Math.PI / 2, (Math.PI * 3) / 2, false);
    g.stroke();
    g.moveTo(46 * f, 2 * f);
    g.arc(46 * f, 24 * f, 22 * f, -Math.PI / 2, Math.PI / 2, false);
    g.stroke();

    g.fillColor = TROPHY_FILL;
    g.rect(-8 * f, -54 * f, 16 * f, 34 * f);
    g.fill();
    g.roundRect(-30 * f, -68 * f, 60 * f, 14 * f, 5 * f);
    g.fill();
    g.roundRect(-42 * f, -82 * f, 84 * f, 12 * f, 6 * f);
    g.fill();

    g.fillColor = PURE_WHITE;
    const starCenterY = 24 * f;
    const outer = 17 * f;
    const inner = 7.5 * f;
    const points: [number, number][] = [];
    for (let index = 0; index < 10; index += 1) {
        const angle = -Math.PI / 2 + (index * Math.PI) / 5;
        const distance = index % 2 === 0 ? outer : inner;
        points.push([
            Math.cos(angle) * distance,
            starCenterY + Math.sin(angle) * distance,
        ]);
    }
    g.moveTo(points[0][0], points[0][1]);
    points.slice(1).forEach(([x, y]) => g.lineTo(x, y));
    g.close();
    g.fill();
}

const SPROUT_CIRCLE = new Color().fromHEX("#F1F7F0");
const SPROUT_RING = new Color().fromHEX("#CFE6CE");
const SPROUT_LEAF_LIGHT = new Color().fromHEX("#6FBF7F");
const SPROUT_LEAF_DARK = new Color().fromHEX("#4C9A5F");
const SPROUT_SOIL = new Color().fromHEX("#B9D9BE");

export function drawSprout(g: Graphics, radius: number): void {
    const f = radius / 104;
    g.fillColor = SPROUT_CIRCLE;
    g.circle(0, 0, radius);
    g.fill();
    g.strokeColor = SPROUT_RING;
    g.lineWidth = 3;
    g.circle(0, 0, radius);
    g.stroke();

    g.fillColor = SPROUT_RING;
    const dots: [number, number, number][] = [
        [-63, 60, 5],
        [61, -54, 6],
        [65, 68, 4],
    ];
    dots.forEach(([x, y, r]) => g.circle(x * f, y * f, r * f));
    g.fill();

    g.strokeColor = SPROUT_LEAF_DARK;
    g.lineWidth = 8 * f;
    g.lineCap = Graphics.LineCap.ROUND;
    g.moveTo(0, -42 * f);
    g.lineTo(0, -84 * f);
    g.stroke();

    g.fillColor = SPROUT_LEAF_LIGHT;
    g.moveTo(0, -42 * f);
    g.bezierCurveTo(-26 * f, -42 * f, -38 * f, -20 * f, -31 * f, -4 * f);
    g.bezierCurveTo(-9 * f, -8 * f, -1 * f, -26 * f, 0, -42 * f);
    g.fill();

    g.fillColor = SPROUT_LEAF_DARK;
    g.moveTo(0, -42 * f);
    g.bezierCurveTo(26 * f, -42 * f, 38 * f, -20 * f, 31 * f, -4 * f);
    g.bezierCurveTo(9 * f, -8 * f, 1 * f, -26 * f, 0, -42 * f);
    g.fill();

    g.fillColor = SPROUT_SOIL;
    g.roundRect(-38 * f, -92 * f, 76 * f, 10 * f, 5 * f);
    g.fill();
}

export function drawBugIcon(g: Graphics, size: number, color: Color): void {
    const f = size / 48;
    g.strokeColor = color;
    g.lineWidth = 3.5 * f;
    g.lineCap = Graphics.LineCap.ROUND;
    g.ellipse(0, 2 * f, 11 * f, 14 * f);
    g.stroke();
    g.moveTo(0, -11 * f);
    g.lineTo(0, 16 * f);
    g.stroke();
    g.moveTo(-4 * f, -11 * f);
    g.lineTo(-9 * f, -19 * f);
    g.moveTo(4 * f, -11 * f);
    g.lineTo(9 * f, -19 * f);
    g.stroke();
    g.moveTo(-11 * f, 0);
    g.lineTo(-18 * f, -3 * f);
    g.moveTo(-11 * f, 6 * f);
    g.lineTo(-18 * f, 9 * f);
    g.moveTo(11 * f, 0);
    g.lineTo(18 * f, -3 * f);
    g.moveTo(11 * f, 6 * f);
    g.lineTo(18 * f, 9 * f);
    g.stroke();
}
