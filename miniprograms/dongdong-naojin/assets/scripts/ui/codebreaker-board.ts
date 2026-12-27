import {
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Mask,
    Node,
    Overflow,
    Tween,
    UITransform,
    Vec3,
    tween,
} from "cc";
import { addLabel, addNode, addPressFeedback } from "./ui-builder.ts";
import {
    feedbackMessage,
    hasAnyHit,
} from "../mini-games/codebreaker/codebreaker.ts";
import { CodebreakerGame } from "../mini-games/codebreaker/codebreaker-game.ts";

// ── 布局常量（严格按设计稿：深棕底 + 顶部历史面板 + 输入行 + 键盘）──────
const CARD_W = 620;
const CARD_H = 654;
const CARD_TOP_Y = 320;
const CARD_CENTER_Y = CARD_TOP_Y - CARD_H / 2;

// 顶部历史面板：米白圆角卡片，固定 4 行。
const PANEL_W = 620;
const PANEL_H = 320;
const PANEL_CENTER_Y = CARD_TOP_Y - PANEL_H / 2;
const HISTORY_ROWS = 4;
const HISTORY_ROW_H = PANEL_H / HISTORY_ROWS;
const PANEL_DIVIDER_X = -50;
const CELL_W = 56;
const CELL_H = 62;
const CELL_GAP = 8;
const CELLS_LEFT_X = -304;
const RING_X = 286;
const RING_RADIUS = 9;

// 题目区反馈文字：视口范围与滚动参数（文字放不下时从右向左循环滚动）。
const CLUE_TEXT_FONT_SIZE = 28;
const CLUE_TEXT_VIEW_LEFT = -44;
const CLUE_TEXT_VIEW_WIDTH = 316;
const CLUE_TEXT_VIEW_CENTER_X = CLUE_TEXT_VIEW_LEFT + CLUE_TEXT_VIEW_WIDTH / 2;
const CLUE_TEXT_MARQUEE_SPEED = 110;
const CLUE_TEXT_MARQUEE_GAP = 48;
const CLUE_TEXT_MARQUEE_PAUSE = 0.4;

/** 估算文本宽度：全角字符按 1 个字号、半角字符按 0.56 个字号（标签尚未排版时的兜底）。 */
function estimateTextWidth(text: string, fontSize: number): number {
    let width = 0;
    for (const ch of text) {
        const code = ch.codePointAt(0) ?? 0;
        width += code <= 0x7f ? fontSize * 0.56 : fontSize;
    }
    return width;
}

// 输入行：挂锁 + 深色密码槽容器 + 退格。
const ACTION_CENTER_Y = -78;
const SLOT_CONTAINER_W = 384;
const SLOT_CONTAINER_H = 124;
const SLOT_CONTAINER_X = 6;
const SLOT_W = 86;
const SLOT_H = 108;
const SLOT_GAP = 8;
const LOCK_X = -259;
const BACKSPACE_X = 261;

// 键盘：第一行 1~5；第二行 6~0 + 右侧金色开锁（高度跨两行，顶部与第一行对齐）。
const KEY_W = 84;
const KEY_H = 82;
const KEY_GAP_X = 15;
const KEY_ROW1_Y = -197;
const KEY_ROW2_Y = -291;
const KEY_START_X = -310 + KEY_W / 2;
const UNLOCK_W = 125;
const UNLOCK_TOP_Y = KEY_ROW1_Y + KEY_H / 2;
const UNLOCK_BOTTOM_Y = KEY_ROW2_Y - KEY_H / 2;
const UNLOCK_H = UNLOCK_TOP_Y - UNLOCK_BOTTOM_Y;
const UNLOCK_CENTER_Y = (UNLOCK_TOP_Y + UNLOCK_BOTTOM_Y) / 2;
const UNLOCK_X = 310 - UNLOCK_W / 2;

// ── 配色（按设计稿取色）──────────────────────────────────────────
const CARD_BG = new Color().fromHEX("#2E2019");
const CARD_BORDER = new Color().fromHEX("#6E5636");
const PANEL_BG = new Color().fromHEX("#F9EAD7");
const PANEL_BORDER = new Color().fromHEX("#E0C79E");
const PANEL_DIVIDER = new Color().fromHEX("#D8C19B");
const CELL_BG = new Color().fromHEX("#FFFFFF");
const CELL_BORDER = new Color().fromHEX("#D8C4A4");
const CELL_DIGIT = new Color().fromHEX("#2A2018");
const FEEDBACK_GREEN = new Color().fromHEX("#4C8A5E");
const FEEDBACK_DARK = new Color().fromHEX("#2A2018");
const SLOT_CONTAINER_BG = new Color().fromHEX("#241712");
const SLOT_CONTAINER_BORDER = new Color().fromHEX("#6E5636");
const SLOT_BG = new Color().fromHEX("#2C1E17");
const SLOT_BORDER = new Color().fromHEX("#5C4830");
const SLOT_ACTIVE_BORDER = new Color().fromHEX("#E8C070");
const SLOT_DIGIT = new Color().fromHEX("#F5E6C8");
const SLOT_PLACEHOLDER_ACTIVE = new Color().fromHEX("#F0DDB0");
const SLOT_PLACEHOLDER_IDLE = new Color().fromHEX("#B8A684");
const KEY_BG = new Color().fromHEX("#FBF6EA");
const KEY_BORDER = new Color().fromHEX("#D9C9AC");
const KEY_DIGIT = new Color().fromHEX("#2A2018");
const UNLOCK_BG = new Color().fromHEX("#E8C68C");
const UNLOCK_BORDER = new Color().fromHEX("#D2A85C");
const UNLOCK_INK = new Color().fromHEX("#3A2A1A");
const LOCK_BODY = new Color().fromHEX("#E3B45A");
const LOCK_BODY_BORDER = new Color().fromHEX("#C7953A");
const LOCK_SHACKLE = new Color().fromHEX("#E4E0D6");
const LOCK_KEYHOLE = new Color().fromHEX("#3A2A1A");
const BACKSPACE_INK = new Color().fromHEX("#F3E4C6");

interface SlotRef {
    index: number;
    node: Node;
    graphics: Graphics;
    label: Label;
}

export interface CodebreakerBoardCallbacks {
    onSolved: () => void;
    /** 答错扣时（-10 秒）时回调，用于刷新/闪烁剩余时间并判断是否超时。 */
    onPenalty?: () => void;
}

export class CodebreakerBoard {
    private readonly game: CodebreakerGame;
    private readonly callbacks: CodebreakerBoardCallbacks;
    private readonly slots: SlotRef[] = [];
    private readonly marqueeNodes: Node[] = [];
    private clueContainer: Node | null = null;
    private disposed = false;

    constructor(
        parent: Node,
        game: CodebreakerGame,
        callbacks: CodebreakerBoardCallbacks,
    ) {
        this.game = game;
        this.callbacks = callbacks;
        this.build(parent);
    }

    dispose(): void {
        this.disposed = true;
        for (const node of this.marqueeNodes) {
            if (node.isValid) Tween.stopAllByTarget(node);
        }
        this.marqueeNodes.length = 0;
    }

    private build(parent: Node): void {
        this.buildCard(parent);
        this.buildCluePanel(parent);
        this.buildActionRow(parent);
        this.buildKeyboard(parent);
        this.renderSlots();
    }

    /** 深棕底卡片（带金色描边）。 */
    private buildCard(parent: Node): void {
        const card = addNode(
            parent,
            "codebreaker-card",
            CARD_W,
            CARD_H,
            0,
            CARD_CENTER_Y,
        );
        const g = card.addComponent(Graphics);
        g.fillColor = CARD_BG;
        g.strokeColor = CARD_BORDER;
        g.lineWidth = 3;
        g.roundRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 24);
        g.fill();
        g.stroke();
    }

    /** 顶部题目区：米白卡片 + 横竖分隔线 + 4 条提示行。 */
    private buildCluePanel(parent: Node): void {
        const panel = addNode(
            parent,
            "clue-panel",
            PANEL_W,
            PANEL_H,
            0,
            PANEL_CENTER_Y,
        );
        const g = panel.addComponent(Graphics);
        g.fillColor = PANEL_BG;
        g.strokeColor = PANEL_BORDER;
        g.lineWidth = 2;
        g.roundRect(-PANEL_W / 2, -PANEL_H / 2, PANEL_W, PANEL_H, 18);
        g.fill();
        g.stroke();
        // 行间横向分隔线。
        for (let row = 1; row < HISTORY_ROWS; row += 1) {
            const y = PANEL_H / 2 - row * HISTORY_ROW_H;
            g.strokeColor = PANEL_DIVIDER;
            g.lineWidth = 1.5;
            g.moveTo(-PANEL_W / 2 + 8, y);
            g.lineTo(PANEL_W / 2 - 8, y);
            g.stroke();
        }
        // 数字区与反馈文字区之间的竖向分隔线。
        g.moveTo(PANEL_DIVIDER_X, -PANEL_H / 2 + 8);
        g.lineTo(PANEL_DIVIDER_X, PANEL_H / 2 - 8);
        g.stroke();

        this.clueContainer = addNode(parent, "clue-rows", 0, 0, 0, 0);
        this.renderClues();
    }

    /** 输入行：金色挂锁 + 深色密码槽 + 退格。 */
    private buildActionRow(parent: Node): void {
        this.buildLock(parent);

        const container = addNode(
            parent,
            "slots-container",
            SLOT_CONTAINER_W,
            SLOT_CONTAINER_H,
            SLOT_CONTAINER_X,
            ACTION_CENTER_Y,
        );
        const cg = container.addComponent(Graphics);
        cg.fillColor = SLOT_CONTAINER_BG;
        cg.strokeColor = SLOT_CONTAINER_BORDER;
        cg.lineWidth = 2;
        cg.roundRect(
            -SLOT_CONTAINER_W / 2,
            -SLOT_CONTAINER_H / 2,
            SLOT_CONTAINER_W,
            SLOT_CONTAINER_H,
            16,
        );
        cg.fill();
        cg.stroke();

        const length = this.game.getCodeLength();
        const slotsTotal = length * SLOT_W + (length - 1) * SLOT_GAP;
        const slotsStartX = -slotsTotal / 2 + SLOT_W / 2;
        for (let index = 0; index < length; index += 1) {
            const node = addNode(
                container,
                `slot-${index}`,
                SLOT_W,
                SLOT_H,
                slotsStartX + index * (SLOT_W + SLOT_GAP),
                0,
            );
            const graphics = node.addComponent(Graphics);
            const label = addLabel(node, "", 56, SLOT_DIGIT, 0, 0, {
                bold: true,
            });
            this.slots.push({ index, node, graphics, label });
        }

        this.buildBackspace(parent);
    }

    /** 左侧金色挂锁图标（银色锁梁 + 金色锁体 + 钥匙孔）。 */
    private buildLock(parent: Node): void {
        const lock = addNode(
            parent,
            "lock-icon",
            90,
            124,
            LOCK_X,
            ACTION_CENTER_Y,
        );
        const g = lock.addComponent(Graphics);
        g.strokeColor = LOCK_SHACKLE;
        g.lineWidth = 10;
        g.lineCap = Graphics.LineCap.ROUND;
        g.moveTo(-22, 6);
        g.lineTo(-22, 16);
        g.arc(0, 16, 22, Math.PI, 0, true);
        g.lineTo(22, 6);
        g.stroke();
        g.fillColor = LOCK_BODY;
        g.strokeColor = LOCK_BODY_BORDER;
        g.lineWidth = 3;
        g.roundRect(-36, -54, 72, 60, 14);
        g.fill();
        g.stroke();
        g.fillColor = LOCK_KEYHOLE;
        g.circle(0, -18, 10);
        g.fill();
        g.roundRect(-4, -42, 8, 20, 3);
        g.fill();
    }

    /** 右侧退格图标 +「退格」文字。 */
    private buildBackspace(parent: Node): void {
        const back = addNode(
            parent,
            "backspace",
            90,
            124,
            BACKSPACE_X,
            ACTION_CENTER_Y,
        );
        const g = back.addComponent(Graphics);
        g.strokeColor = BACKSPACE_INK;
        g.lineWidth = 4;
        g.lineJoin = Graphics.LineJoin.ROUND;
        g.moveTo(-24, 4);
        g.lineTo(-12, 19);
        g.lineTo(20, 19);
        g.lineTo(20, -11);
        g.lineTo(-12, -11);
        g.close();
        g.stroke();
        g.moveTo(-2, 11);
        g.lineTo(10, -3);
        g.moveTo(10, 11);
        g.lineTo(-2, -3);
        g.stroke();
        addLabel(back, "退格", 24, BACKSPACE_INK, 0, -38);
        addPressFeedback(back, () => this.handleBackspace());
    }

    /** 数字键盘：1~5 / 6~0 + 金色开锁。 */
    private buildKeyboard(parent: Node): void {
        const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
        digits.forEach((digit, index) => {
            const row = Math.floor(index / 5);
            const col = index % 5;
            const x = KEY_START_X + col * (KEY_W + KEY_GAP_X);
            const y = row === 0 ? KEY_ROW1_Y : KEY_ROW2_Y;
            const node = addNode(parent, `key-${digit}`, KEY_W, KEY_H, x, y);
            const g = node.addComponent(Graphics);
            g.fillColor = KEY_BG;
            g.strokeColor = KEY_BORDER;
            g.lineWidth = 2;
            g.roundRect(-KEY_W / 2, -KEY_H / 2, KEY_W, KEY_H, 14);
            g.fill();
            g.stroke();
            addLabel(node, `${digit}`, 50, KEY_DIGIT, 0, 0, { bold: true });
            addPressFeedback(node, () => this.handleDigit(digit));
        });

        const unlock = addNode(
            parent,
            "unlock",
            UNLOCK_W,
            UNLOCK_H,
            UNLOCK_X,
            UNLOCK_CENTER_Y,
        );
        const ug = unlock.addComponent(Graphics);
        ug.fillColor = UNLOCK_BG;
        ug.strokeColor = UNLOCK_BORDER;
        ug.lineWidth = 2;
        ug.roundRect(-UNLOCK_W / 2, -UNLOCK_H / 2, UNLOCK_W, UNLOCK_H, 14);
        ug.fill();
        ug.stroke();
        // 上方：锁图标（锁梁 + 锁体 + 钥匙孔）。
        ug.strokeColor = UNLOCK_INK;
        ug.lineWidth = 5;
        ug.lineCap = Graphics.LineCap.ROUND;
        ug.moveTo(-10, 28);
        ug.lineTo(-10, 34);
        ug.arc(0, 34, 10, Math.PI, 0, true);
        ug.lineTo(10, 28);
        ug.stroke();
        ug.fillColor = UNLOCK_INK;
        ug.roundRect(-17, 4, 34, 26, 7);
        ug.fill();
        ug.fillColor = UNLOCK_BG;
        ug.circle(0, 20, 4);
        ug.fill();
        ug.roundRect(-2, 11, 4, 10, 2);
        ug.fill();
        // 下方：「开锁」文字。
        addLabel(unlock, "开锁", 30, UNLOCK_INK, 0, -34, { bold: true });
        addPressFeedback(unlock, () => this.handleSubmit());
    }

    private handleDigit(digit: number): void {
        if (this.disposed) return;
        this.game.inputDigit(digit);
        this.renderSlots();
    }

    private handleBackspace(): void {
        if (this.disposed) return;
        this.game.backspace();
        this.renderSlots();
    }

    private handleSubmit(): void {
        if (this.disposed) return;
        const outcome = this.game.submitGuess();
        if (outcome === "incomplete") {
            this.shakeSlots();
            return;
        }
        if (outcome === "ignored") return;
        this.renderSlots();
        if (outcome === "solved") {
            this.callbacks.onSolved();
            return;
        }
        // 答错：密码槽已清空，扣 10 秒倒计时并抖动提示，可继续作答（不限次数）。
        this.shakeSlots();
        this.callbacks.onPenalty?.();
    }

    /** 渲染题目区 4 条提示（静态，一局固定）。 */
    private renderClues(): void {
        const container = this.clueContainer;
        if (container === null) return;
        const clues = this.game.getClues();
        const topRowY = PANEL_CENTER_Y + PANEL_H / 2 - HISTORY_ROW_H / 2;
        clues.forEach((clue, index) => {
            const rowY = topRowY - index * HISTORY_ROW_H;
            const row = addNode(container, `clue-row-${index}`, 0, 0, 0, rowY);
            // 左侧 4 个白底小格。
            clue.guess.forEach((digit, cellIndex) => {
                const cellX =
                    CELLS_LEFT_X + CELL_W / 2 + cellIndex * (CELL_W + CELL_GAP);
                const cell = addNode(
                    row,
                    `cell-${cellIndex}`,
                    CELL_W,
                    CELL_H,
                    cellX,
                    0,
                );
                const cg = cell.addComponent(Graphics);
                cg.fillColor = CELL_BG;
                cg.strokeColor = CELL_BORDER;
                cg.lineWidth = 2;
                cg.roundRect(-CELL_W / 2, -CELL_H / 2, CELL_W, CELL_H, 10);
                cg.fill();
                cg.stroke();
                addLabel(cell, `${digit}`, 36, CELL_DIGIT, 0, 0, {
                    bold: true,
                });
            });
            // 右侧中文反馈句：字号加大，放不下时从右向左滚动播放。
            const hit = hasAnyHit(clue);
            const message = feedbackMessage(clue, this.game.getCodeLength());
            this.addClueText(
                row,
                message,
                hit ? FEEDBACK_GREEN : FEEDBACK_DARK,
            );
            // 命中行最右端绿色小圆圈。
            if (hit) {
                const ring = addNode(
                    row,
                    "hit-ring",
                    RING_RADIUS * 2 + 6,
                    RING_RADIUS * 2 + 6,
                    RING_X,
                    0,
                );
                const rg = ring.addComponent(Graphics);
                rg.strokeColor = FEEDBACK_GREEN;
                rg.lineWidth = 3;
                rg.circle(0, 0, RING_RADIUS);
                rg.stroke();
            }
        });
    }

    /**
     * 题目行右侧反馈文字：字号加大；文字超出视口时在视口内从右向左循环滚动播放，
     * 放得下时左对齐静态显示。
     */
    private addClueText(row: Node, message: string, color: Color): void {
        const viewport = addNode(
            row,
            "clue-text-viewport",
            CLUE_TEXT_VIEW_WIDTH,
            HISTORY_ROW_H,
            CLUE_TEXT_VIEW_CENTER_X,
            0,
        );
        viewport.addComponent(Mask);
        const label = addLabel(
            viewport,
            message,
            CLUE_TEXT_FONT_SIZE,
            color,
            0,
            0,
        );
        label.overflow = Overflow.NONE;
        label.horizontalAlign = HorizontalTextAlignment.LEFT;
        label.updateRenderData(true);
        const transform = label.node.getComponent(UITransform);
        if (transform === null) return;
        // 左边缘对齐节点原点，便于按文本宽度计算滚动起止位置。
        transform.setAnchorPoint(0, 0.5);
        const measured = transform.width;
        const textWidth =
            measured > 0
                ? measured
                : estimateTextWidth(message, label.fontSize);
        if (textWidth <= CLUE_TEXT_VIEW_WIDTH) {
            // 在显示范围内：左对齐静态显示，不滚动。
            label.node.setPosition(-CLUE_TEXT_VIEW_WIDTH / 2, 0);
            return;
        }
        // 放不下：从视口右侧进入，向左滚动至完全移出后循环播放。
        const startX = CLUE_TEXT_VIEW_WIDTH / 2;
        const endX = -(textWidth + CLUE_TEXT_MARQUEE_GAP);
        const duration = (startX - endX) / CLUE_TEXT_MARQUEE_SPEED;
        const node = label.node;
        node.setPosition(startX, 0);
        tween(node)
            .call(() => node.setPosition(startX, 0))
            .delay(CLUE_TEXT_MARQUEE_PAUSE)
            .by(duration, { position: new Vec3(endX - startX, 0, 0) })
            .union()
            .repeatForever()
            .start();
        this.marqueeNodes.push(node);
    }

    /** 渲染 4 个密码槽：已输入位显示数字，当前待输入位金色描边 + 槽底金色短横线。 */
    private renderSlots(): void {
        const slots = this.game.getSlots();
        const activeIndex = slots.indexOf(-1);
        this.slots.forEach((slot, index) => {
            const value = slots[index];
            const halfW = SLOT_W / 2;
            const halfH = SLOT_H / 2;
            const active = index === activeIndex;
            const filled = value !== undefined && value !== -1;
            slot.graphics.clear();
            slot.graphics.fillColor = SLOT_BG;
            slot.graphics.strokeColor = active
                ? SLOT_ACTIVE_BORDER
                : SLOT_BORDER;
            slot.graphics.lineWidth = active ? 5 : 2;
            slot.graphics.roundRect(-halfW, -halfH, SLOT_W, SLOT_H, 12);
            slot.graphics.fill();
            slot.graphics.stroke();
            if (active) {
                slot.graphics.fillColor = SLOT_ACTIVE_BORDER;
                slot.graphics.roundRect(-14, -halfH + 8, 28, 5, 2);
                slot.graphics.fill();
            }
            if (filled) {
                slot.label.string = `${value}`;
                slot.label.color = SLOT_DIGIT;
            } else {
                slot.label.string = "?";
                slot.label.color = active
                    ? SLOT_PLACEHOLDER_ACTIVE
                    : SLOT_PLACEHOLDER_IDLE;
            }
        });
    }

    private shakeSlots(): void {
        for (const slot of this.slots) {
            const baseX = slot.node.position.x;
            tween(slot.node)
                .to(0.05, {
                    position: new Vec3(baseX + 6, slot.node.position.y, 0),
                })
                .to(0.05, {
                    position: new Vec3(baseX - 6, slot.node.position.y, 0),
                })
                .to(0.05, {
                    position: new Vec3(baseX, slot.node.position.y, 0),
                })
                .start();
        }
    }
}
