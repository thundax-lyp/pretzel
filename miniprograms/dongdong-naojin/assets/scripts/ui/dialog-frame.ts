import {
    BlockInputEvents,
    Color,
    Node,
    UITransform,
    Vec3,
    tween,
    view,
} from "cc";
import { computeDialogScale } from "./dialog-fit.ts";
import { addGraphics, addLabel, WHITE } from "./ui-builder.ts";

// 对话框面板统一按可见区域等比缩小，避免窄屏手机上左右溢出。
function fitScale(panel: Node): number {
    const transform = panel.getComponent(UITransform);
    if (transform === null) return 1;
    const visible = view.getVisibleSize();
    return computeDialogScale(
        transform.contentSize.width,
        transform.contentSize.height,
        visible.width,
        visible.height,
    );
}

export function addDialogMask(parent: Node): Node {
    const mask = addGraphics(parent, 4000, 1400, 0, 0);
    mask.node.name = "dialog-mask";
    mask.fillColor = new Color(24, 19, 14, 112);
    mask.rect(-2000, -700, 4000, 1400);
    mask.fill();
    mask.node.addComponent(BlockInputEvents);
    return mask.node;
}

export function addDialogPanel(
    parent: Node,
    name: string,
    width: number,
    height: number,
    centerY: number,
    radius = 36,
    stroke?: Color,
): Node {
    const graphics = addGraphics(parent, width, height, 0, centerY);
    graphics.node.name = name;
    graphics.fillColor = WHITE;
    if (stroke !== undefined) {
        graphics.strokeColor = stroke;
        graphics.lineWidth = 1.5;
    }
    graphics.roundRect(-width / 2, -height / 2, width, height, radius);
    graphics.fill();
    if (stroke !== undefined) graphics.stroke();
    graphics.node.addComponent(BlockInputEvents);
    const scale = fitScale(graphics.node);
    graphics.node.setScale(scale, scale, 1);
    return graphics.node;
}

export function playDialogIn(panel: Node): void {
    const target = fitScale(panel);
    panel.setScale(target * 0.94, target * 0.94, 1);
    tween(panel)
        .to(0.18, { scale: new Vec3(target, target, 1) }, { easing: "backOut" })
        .start();
}

export function playDialogOut(
    container: Node,
    panelName: string,
    onDone: () => void,
): void {
    const panel = container.getChildByName(panelName);
    if (panel === null) {
        container.destroy();
        onDone();
        return;
    }
    const target = fitScale(panel) * 0.94;
    tween(panel)
        .to(0.12, { scale: new Vec3(target, target, 1) })
        .call(() => {
            container.destroy();
            onDone();
        })
        .start();
}

export function showToast(host: Node, message: string): void {
    if (!host.isValid) return;
    const previous = host.getChildByName("dialog-toast");
    if (previous !== null) previous.destroy();
    const toast = addGraphics(host, 420, 88, 0, -500);
    const toastNode = toast.node;
    if (toastNode === null || !toastNode.isValid) return;
    toastNode.name = "dialog-toast";
    toast.fillColor = new Color(31, 31, 31, 235);
    toast.roundRect(-210, -44, 420, 88, 20);
    toast.fill();
    toastNode.addComponent(BlockInputEvents);
    addLabel(toastNode, message, 30, WHITE, 0, 0);
    setTimeout(() => {
        if (toastNode.isValid) toastNode.destroy();
    }, 1600);
}
