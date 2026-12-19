import { Color, Graphics, HorizontalTextAlignment, Label, Node } from "cc";
import {
    addGraphics,
    addLabel,
    addNode,
    scaleFontSize,
    WHITE,
} from "./ui-builder.ts";
import {
    REACTION_ROUNDS,
    ReactionGame,
} from "../mini-games/reaction/reaction-game.ts";

const CENTER_Y = 7;
const CHIP_Y = -373;
const CHIP_WIDTH = 210;
const CHIP_HEIGHT = 128;
const CHIP_X = [-226, 0, 226];

const GREEN = new Color().fromHEX("#2BB24C");
const RED = new Color().fromHEX("#E25B4A");
// 成功点击后圆钮的中性暖灰：与页面奶白/暖灰基调一致，避免继续停留在绿色。
const RESULT_GRAY = new Color().fromHEX("#B3ABA0");
const GREEN_RING = new Color(43, 178, 76, 31);
const GREEN_RING_SOFT = new Color(43, 178, 76, 66);
const WHITE_RING = new Color(255, 255, 255, 46);
const SUBTLE_WHITE = new Color(255, 255, 255, 235);
const DONE_BG = new Color().fromHEX("#EDF6ED");
const DONE_BORDER = new Color().fromHEX("#C9E3CB");
const DONE_TEXT = new Color().fromHEX("#2F7A45");
const ACTIVE_BG = new Color().fromHEX("#FFF1E3");
const ACTIVE_BORDER = new Color().fromHEX("#F3DCC2");
const ACTIVE_TEXT = new Color().fromHEX("#B26B00");
const PENDING_BORDER = new Color().fromHEX("#EFE3D2");
const PENDING_TEXT = new Color().fromHEX("#A89680");

interface ChipRef {
    node: Node;
    graphics: Graphics;
    title: Label;
    value: Label;
    badge: Node;
}

export interface ReactionBoardCallbacks {
    onSolved: () => void;
    onRoundLabel: (text: string) => void;
    onTimePenalty: (remainingMs: number) => void;
}

type Phase = "waiting" | "signal" | "result";

export class ReactionBoard {
    private readonly game: ReactionGame;
    private readonly callbacks: ReactionBoardCallbacks;
    private readonly chips: ChipRef[] = [];
    private mainCircle: Graphics | null = null;
    private headline: Label | null = null;
    private subtitle: Label | null = null;
    private phase: Phase = "waiting";
    private signalAt = 0;
    private waitTimer: ReturnType<typeof setTimeout> | null = null;
    private fakeTimer: ReturnType<typeof setTimeout> | null = null;
    private fakeEndTimer: ReturnType<typeof setTimeout> | null = null;
    private nextTimer: ReturnType<typeof setTimeout> | null = null;
    private disposed = false;

    constructor(
        parent: Node,
        game: ReactionGame,
        callbacks: ReactionBoardCallbacks,
    ) {
        this.game = game;
        this.callbacks = callbacks;
        this.build(parent);
        this.renderChips();
        this.startWaiting();
    }

    dispose(): void {
        this.disposed = true;
        [
            this.waitTimer,
            this.fakeTimer,
            this.fakeEndTimer,
            this.nextTimer,
        ].forEach((timer) => {
            if (timer !== null) clearTimeout(timer);
        });
    }

    private build(parent: Node): void {
        const touchLayer = addNode(
            parent,
            "reaction-touch",
            4000,
            800,
            0,
            -100,
        );
        touchLayer.on(Node.EventType.TOUCH_END, () => this.handleTap());

        this.mainCircle = addGraphics(parent, 660, 660, 0, CENTER_Y);
        this.drawCircle(GREEN);

        this.headline = addLabel(
            parent,
            "快点击！",
            96,
            WHITE,
            0,
            CENTER_Y + 43,
            {
                bold: true,
            },
        );
        this.subtitle = addLabel(
            parent,
            "在屏幕任意位置点击",
            60,
            SUBTLE_WHITE,
            0,
            CENTER_Y - 40,
            {
                width: 560,
                align: HorizontalTextAlignment.CENTER,
            },
        );

        this.buildChips(parent);
    }

    private buildChips(parent: Node): void {
        for (let index = 0; index < REACTION_ROUNDS; index += 1) {
            const node = addNode(
                parent,
                `round-chip-${index}`,
                CHIP_WIDTH,
                CHIP_HEIGHT,
                CHIP_X[index],
                CHIP_Y,
            );
            const graphics = node.addComponent(Graphics);
            const title = addLabel(
                node,
                `第 ${index + 1} 轮`,
                44,
                DONE_TEXT,
                2,
                28,
                {
                    width: 170,
                    align: HorizontalTextAlignment.LEFT,
                    lineHeight: 53,
                },
            );
            const value = addLabel(node, "待测", 34, PENDING_TEXT, 2, -28, {
                width: 170,
                align: HorizontalTextAlignment.LEFT,
                bold: true,
            });
            const badge = addNode(node, "chip-badge", 30, 30, 86, 44);
            const badgeGraphics = badge.addComponent(Graphics);
            badgeGraphics.fillColor = GREEN;
            badgeGraphics.circle(0, 0, 15);
            badgeGraphics.fill();
            badgeGraphics.strokeColor = WHITE;
            badgeGraphics.lineWidth = 3.5;
            badgeGraphics.lineCap = Graphics.LineCap.ROUND;
            badgeGraphics.moveTo(-6, 0);
            badgeGraphics.lineTo(-2, -6);
            badgeGraphics.lineTo(7, 5);
            badgeGraphics.stroke();
            badge.active = false;
            this.chips.push({ node, graphics, title, value, badge });
        }
    }

    private drawCircle(fill: Color): void {
        const circle = this.mainCircle;
        if (circle === null) return;
        circle.clear();
        circle.strokeColor = GREEN_RING;
        circle.lineWidth = 8;
        circle.circle(0, CENTER_Y, 330);
        circle.stroke();
        circle.strokeColor = GREEN_RING_SOFT;
        circle.circle(0, CENTER_Y, 298);
        circle.stroke();
        circle.fillColor = fill;
        circle.circle(0, CENTER_Y, 272);
        circle.fill();
        circle.strokeColor = WHITE_RING;
        circle.lineWidth = 3;
        circle.circle(0, CENTER_Y, 244);
        circle.stroke();
    }

    private startWaiting(): void {
        this.phase = "waiting";
        this.drawCircle(RED);
        if (this.headline !== null) this.headline.string = "等待…";
        if (this.subtitle !== null) this.subtitle.string = "后立即点击";
        this.callbacks.onRoundLabel(
            `第${this.game.getRoundIndex()}轮 / 共${REACTION_ROUNDS}轮`,
        );
        const waitMs = 1200 + Math.random() * 2300;
        this.waitTimer = setTimeout(() => {
            this.waitTimer = null;
            if (!this.disposed) this.startSignal();
        }, waitMs);
        if (this.game.hasFakeMove()) this.scheduleFakeMove(waitMs);
    }

    private scheduleFakeMove(waitMs: number): void {
        const delay = 400 + Math.random() * Math.max(200, waitMs - 700);
        this.fakeTimer = setTimeout(() => {
            this.fakeTimer = null;
            if (this.disposed || this.phase !== "waiting") return;
            this.drawCircle(GREEN);
            this.fakeEndTimer = setTimeout(() => {
                this.fakeEndTimer = null;
                if (this.disposed || this.phase !== "waiting") return;
                this.drawCircle(RED);
            }, 160);
        }, delay);
    }

    private startSignal(): void {
        this.phase = "signal";
        this.signalAt = Date.now();
        this.drawCircle(GREEN);
        if (this.headline !== null) this.headline.string = "快点击！";
        if (this.subtitle !== null) this.subtitle.string = "在屏幕任意位置点击";
    }

    private handleTap(): void {
        if (this.disposed) return;
        if (this.phase === "waiting") {
            this.game.earlyTap();
            this.clearRoundTimers();
            this.phase = "result";
            if (this.headline !== null) this.headline.string = "太早了";
            if (this.subtitle !== null) this.subtitle.string = "重新开始本轮";
            const remaining = this.applyTimePenalty();
            if (remaining !== null && remaining <= 0) return;
            this.nextTimer = setTimeout(() => {
                this.nextTimer = null;
                if (!this.disposed) this.startWaiting();
            }, 800);
            return;
        }
        if (this.phase === "result") {
            this.applyTimePenalty();
            return;
        }
        if (this.phase !== "signal") return;
        const reaction = Date.now() - this.signalAt;
        const outcome = this.game.recordReaction(reaction);
        if (outcome === "ignored") return;
        this.phase = "result";
        // 点击成功立即由绿色切成灰色，标题换成本次毫秒数，副标题给出正反馈。
        this.drawCircle(RESULT_GRAY);
        if (this.headline !== null)
            this.headline.string = `${Math.round(reaction)} ms`;
        if (this.subtitle !== null) this.subtitle.string = "你真厉害！";
        this.renderChips();
        if (outcome === "done") {
            this.callbacks.onRoundLabel("3 轮完成");
            this.callbacks.onSolved();
            return;
        }
        this.nextTimer = setTimeout(() => {
            this.nextTimer = null;
            if (!this.disposed) this.startWaiting();
        }, 800);
    }

    private applyTimePenalty(): number | null {
        const remaining = this.game.applyTimePenalty();
        if (remaining !== null) this.callbacks.onTimePenalty(remaining);
        return remaining;
    }

    private clearRoundTimers(): void {
        [this.waitTimer, this.fakeTimer, this.fakeEndTimer].forEach((timer) => {
            if (timer !== null) clearTimeout(timer);
        });
        this.waitTimer = null;
        this.fakeTimer = null;
        this.fakeEndTimer = null;
    }

    private renderChips(): void {
        const reactions = this.game.getReactions();
        const solved = this.game.isSolved();
        this.chips.forEach((chip, index) => {
            const done = index < reactions.length;
            const active = index === reactions.length && !solved;
            chip.graphics.clear();
            if (done) {
                chip.graphics.fillColor = DONE_BG;
                chip.graphics.strokeColor = DONE_BORDER;
            } else if (active) {
                chip.graphics.fillColor = ACTIVE_BG;
                chip.graphics.strokeColor = ACTIVE_BORDER;
            } else {
                chip.graphics.fillColor = WHITE;
                chip.graphics.strokeColor = PENDING_BORDER;
            }
            chip.graphics.lineWidth = 2;
            chip.graphics.roundRect(
                -CHIP_WIDTH / 2,
                -CHIP_HEIGHT / 2,
                CHIP_WIDTH,
                CHIP_HEIGHT,
                20,
            );
            chip.graphics.fill();
            chip.graphics.stroke();

            chip.title.color = done
                ? DONE_TEXT
                : active
                  ? ACTIVE_TEXT
                  : PENDING_TEXT;
            chip.value.color = done
                ? DONE_TEXT
                : active
                  ? new Color().fromHEX("#FF7A00")
                  : PENDING_TEXT;
            chip.value.fontSize = scaleFontSize(done ? 40 : 34);
            chip.value.lineHeight = Math.round(chip.value.fontSize * 1.4);
            chip.value.isBold = true;
            chip.value.string = done
                ? `${reactions[index]} ms`
                : active
                  ? "进行中"
                  : "待测";
            chip.badge.active = done;
        });
    }
}
