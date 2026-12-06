import { BlockInputEvents, Color, Node, Vec3, tween } from "cc";
import { addGraphics, addLabel, WHITE } from "./ui-builder.ts";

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
    return graphics.node;
}

export function playDialogIn(panel: Node): void {
    panel.setScale(0.94, 0.94, 1);
    tween(panel)
        .to(0.18, { scale: new Vec3(1, 1, 1) }, { easing: "backOut" })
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
    tween(panel)
        .to(0.12, { scale: new Vec3(0.94, 0.94, 1) })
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
