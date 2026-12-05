import {
    Component,
    Graphics,
    Label,
    Node,
    ResolutionPolicy,
    view,
    Widget,
    _decorator,
} from "cc";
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
    GREEN,
    INK,
    ORANGE,
    PEACH,
    SKY,
    FOG,
    WHITE,
} from "./ui-builder.ts";
import { drawBulbIcon } from "./icons.ts";
import { HomeUI } from "./home-ui.ts";

const { ccclass } = _decorator;

const HEALTH_NOTICES = [
    "抵制不良游戏，拒绝盗版游戏。",
    "注意自我保护，谨防受骗上当。",
    "适度游戏益脑，沉迷游戏伤身。",
    "合理安排时间，享受健康生活。",
].join("\n");

const COMPANY_NAME = "上海四象无忧数字娱乐科技有限公司";

@ccclass("LoadingUI")
export class LoadingUI extends Component {
    private rootNode: Node | null = null;
    private progress = 0;
    private finished = false;
    private barFill: Graphics | null = null;
    private percentLabel: Label | null = null;

    private readonly tick = (): void => {
        if (this.finished) {
            this.unschedule(this.tick);
            this.showHome();
            return;
        }
        this.setProgress(Math.min(100, this.progress + 1.5));
        if (this.progress >= 100) this.finished = true;
    };

    onLoad(): void {
        view.setDesignResolutionSize(750, 1334, ResolutionPolicy.FIXED_HEIGHT);
        this.buildRoot();
    }

    start(): void {
        this.setProgress(0);
        this.schedule(this.tick, 0.03);
    }

    setProgress(value: number): void {
        const clamped = Math.max(0, Math.min(100, value));
        this.progress = clamped;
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

    private showHome(): void {
        this.rootNode?.destroy();
        this.rootNode = null;
        this.node.addComponent(HomeUI);
        this.destroy();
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
        addLabel(root, "每天动动脑，快乐每一天", 34, BROWN, 0, 220);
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
        const divider = addGraphics(root, 622, 1, 0, -334);
        divider.fillColor = DIVIDER;
        divider.rect(-311, -0.5, 622, 1);
        divider.fill();

        addLabel(root, "健康游戏忠告", 26, INK, -88, -381, {
            bold: true,
            width: 446,
        });
        addLabel(root, HEALTH_NOTICES, 24, DARK, -88, -487, {
            lineHeight: 37,
            width: 446,
        });
        addLabel(root, COMPANY_NAME, 24, DARK, -88, -592, {
            width: 446,
        });

        const badge = addGraphics(root, 148, 118, 237, -487);
        badge.fillColor = WHITE;
        badge.strokeColor = GREEN;
        badge.lineWidth = 3;
        badge.roundRect(-74, -59, 148, 118, 10);
        badge.fill();
        badge.stroke();

        addLabel(root, "8+", 52, GREEN, 237, -465, {
            bold: true,
            lineHeight: 56,
        });
        addLabel(root, "适龄提示", 19, GREEN, 237, -521);
    }
}
