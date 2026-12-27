import {
    BlockInputEvents,
    Component,
    Graphics,
    Label,
    Node,
    Rect,
    ResolutionPolicy,
    Size,
    Sprite,
    SpriteFrame,
    Texture2D,
    UIOpacity,
    UITransform,
    Widget,
    _decorator,
    resources,
    tween,
    view,
} from "cc";
import type { Tween } from "cc";
import {
    addGraphics,
    addLabel,
    addNode,
    addTitle,
    BAR_BORDER,
    BROWN,
    CREAM,
    DARK,
    DIVIDER,
    INK,
    ORANGE,
    PEACH,
    SKY,
    FOG,
    WHITE,
} from "./ui-builder.ts";
import { computePageScale } from "./dialog-fit.ts";
import { drawBulbIcon } from "./icons.ts";
import { HomeUI } from "./home-ui.ts";
import { LOADING_DURATION_MS, LoadingClock } from "./loading-clock.ts";

const { ccclass } = _decorator;

const HEALTH_NOTICES = [
    "抵制不良游戏，拒绝盗版游戏。",
    "注意自我保护，谨防受骗上当。",
    "适度游戏益脑，沉迷游戏伤身。",
    "合理安排时间，享受健康生活。",
].join("\n");

const COMPANY_NAME = "上海四象无忧数字娱乐科技有限公司";

function nowMs(): number {
    return globalThis.performance?.now?.() ?? Date.now();
}

@ccclass("LoadingUI")
export class LoadingUI extends Component {
    private rootNode: Node | null = null;
    private finished = false;
    private barFill: Graphics | null = null;
    private percentLabel: Label | null = null;
    private readonly clock = new LoadingClock();
    private fadeTween: Tween<UIOpacity> | null = null;
    private transitionTimer: ReturnType<typeof setTimeout> | null = null;

    onLoad(): void {
        view.setDesignResolutionSize(750, 1334, ResolutionPolicy.FIXED_HEIGHT);
        this.buildRoot();
    }

    start(): void {
        this.setProgress(0);
        this.clock.start(nowMs());
        this.transitionTimer = setTimeout(this.onDeadline, LOADING_DURATION_MS);
    }

    update(): void {
        this.advanceLoading();
    }

    private readonly onDeadline = (): void => {
        this.transitionTimer = null;
        this.advanceLoading();
    };

    private advanceLoading(): void {
        if (this.finished) return;
        const frame = this.clock.sample(nowMs());
        this.setProgress(frame.progress);
        if (!frame.shouldEnterHome) return;
        this.finished = true;
        this.beginHomeTransition();
    }

    setProgress(value: number): void {
        const clamped = Math.max(0, Math.min(100, value));
        if (this.percentLabel !== null) {
            this.percentLabel.string = `${Math.floor(clamped)}%`;
        }
        if (this.barFill !== null) {
            const g = this.barFill;
            g.clear();
            const w = (520 * clamped) / 100;
            if (w >= 2) {
                g.fillColor = ORANGE;
                g.roundRect(-w / 2, -10, w, 20, 10);
                g.fill();
            }
        }
    }

    private beginHomeTransition(): void {
        const root = this.rootNode;
        if (root === null) return;

        this.node.addComponent(HomeUI);
        root.setSiblingIndex(this.node.children.length - 1);
        root.addComponent(BlockInputEvents);
        const opacity = root.addComponent(UIOpacity);
        this.fadeTween = tween(opacity)
            .to(0.24, { opacity: 0 }, { easing: "sineOut" })
            .call(() => this.completeHomeTransition())
            .start();
    }

    private completeHomeTransition(): void {
        const root = this.rootNode;
        this.rootNode = null;
        this.fadeTween = null;
        root?.destroy();
        this.destroy();
    }

    onDestroy(): void {
        if (this.transitionTimer !== null) {
            clearTimeout(this.transitionTimer);
            this.transitionTimer = null;
        }
        this.clock.stop();
        this.fadeTween?.stop();
        this.fadeTween = null;
        const root = this.rootNode;
        this.rootNode = null;
        root?.destroy();
        this.barFill = null;
        this.percentLabel = null;
    }

    private buildRoot(): void {
        const root = addNode(this.node, "loading-root", 0, 0, 0, 0);
        const widget = root.addComponent(Widget);
        widget.isAlignLeft = true;
        widget.isAlignRight = true;
        widget.isAlignTop = true;
        widget.isAlignBottom = true;
        widget.left = 0;
        widget.right = 0;
        widget.top = 0;
        widget.bottom = 0;
        this.rootNode = root;
        this.paintBackground(root);
        this.paintLogo(root);
        this.paintProgress(root);
        this.paintNotice(root);
    }

    private paintBackground(root: Node): void {
        const backdrop = addGraphics(root, 4000, 1400, 0, 0);
        backdrop.fillColor = CREAM;
        backdrop.rect(-2000, -700, 4000, 1400);
        backdrop.fill();

        const bubble1 = addGraphics(root, 520, 520, -285, 577);
        bubble1.fillColor = SKY;
        bubble1.circle(0, 0, 260);
        bubble1.fill();

        const bubble2 = addGraphics(root, 360, 360, 325, 377);
        bubble2.fillColor = PEACH;
        bubble2.circle(0, 0, 180);
        bubble2.fill();

        const bubble3 = addGraphics(root, 980, 560, 0, -637);
        bubble3.fillColor = FOG;
        bubble3.ellipse(0, 0, 490, 280);
        bubble3.fill();
    }

    private paintLogo(root: Node): void {
        const plate = addGraphics(root, 176, 176, 0, 483);
        plate.fillColor = ORANGE;
        plate.roundRect(-88, -88, 176, 176, 46);
        plate.fill();

        const bulb = addGraphics(root, 112, 112, 0, 483);
        drawBulbIcon(bulb, 112, WHITE);

        addTitle(root, 0, 316, 86);
        addLabel(root, "开心快乐每一天", 34, BROWN, 0, 220);
    }

    private paintProgress(root: Node): void {
        const track = addGraphics(root, 520, 24, 0, -203);
        track.fillColor = WHITE;
        track.strokeColor = BAR_BORDER;
        track.lineWidth = 2;
        track.roundRect(-260, -12, 520, 24, 12);
        track.fill();
        track.stroke();

        this.barFill = addGraphics(root, 520, 24, 0, -203);
        this.percentLabel = addLabel(root, "0%", 76, INK, 0, -123, {
            bold: true,
            lineHeight: 76,
        });
        addLabel(root, "正在准备题目…", 32, BROWN, 0, -253);
    }

    private paintNotice(root: Node): void {
        // 底部信息按可见宽度整体缩放，窄屏上不裁切、不贴到屏幕底边。
        const notice = addNode(root, "loading-notice", 0, 0, 0, 0);
        const scale = computePageScale(622, view.getVisibleSize().width);
        notice.setScale(scale, scale, 1);

        const divider = addGraphics(notice, 622, 1, 0, -334);
        divider.fillColor = DIVIDER;
        divider.rect(-311, -0.5, 622, 1);
        divider.fill();

        addLabel(notice, "健康游戏忠告", 26, INK, -88, -381, {
            bold: true,
            width: 446,
        });
        addLabel(notice, HEALTH_NOTICES, 24, DARK, -88, -487, {
            lineHeight: 37,
            width: 446,
            height: 37 * 4,
        });
        addLabel(notice, COMPANY_NAME, 24, DARK, -88, -592, {
            width: 446,
        });

        this.paintAgeBadge(notice);
    }

    private paintAgeBadge(parent: Node): void {
        const badge = addNode(parent, "age-badge", 0, 0, 237, -487);
        const sprite = badge.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        resources.load("8/texture", Texture2D, (error, texture) => {
            if (error || !badge.isValid) return;
            const frame = new SpriteFrame("age-badge");
            frame.reset({
                texture,
                rect: new Rect(0, 0, texture.width, texture.height),
                originalSize: new Size(texture.width, texture.height),
            });
            sprite.spriteFrame = frame;
            const aspect =
                frame.originalSize.height > 0
                    ? frame.originalSize.width / frame.originalSize.height
                    : 1;
            const height = 118;
            badge
                .getComponent(UITransform)
                ?.setContentSize(height * aspect, height);
        });
    }
}
