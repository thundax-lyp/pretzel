import {
    Graphics,
    Tween,
    Mask,
    Node,
    Rect,
    Size,
    SpriteFrame,
    Texture2D,
    UITransform,
    Vec3,
    tween,
} from "cc";
import { ButtonPress } from "../ui/button-press";
import { color, picture, uiNode } from "../ui/nodes";

// Coordinates in the 1125 × 2436 artwork, measured from its top left.
export function showGameGuide(
    layer: Node,
    texture: Texture2D,
    close: () => void,
): void {
    const bounds = layer.getComponent(UITransform)!;
    const shade = uiNode(layer, "Shade").addComponent(Graphics);
    const container = uiNode(layer, "GuideLayout");
    const fit = () => {
        const { width, height } = bounds;
        shade.clear();
        shade.fillColor = color("#06182DCA");
        shade.rect(-width / 2, -height / 2, width, height);
        shade.fill();
        const scale = Math.min(width / 1125, height / 1900);
        container.setScale(scale, scale, 1);
    };
    fit();
    layer.on(Node.EventType.SIZE_CHANGED, fit);
    const visual = uiNode(container, "GuideVisual");
    const shadow = uiNode(visual, "PanelShadow").addComponent(Graphics);
    shadow.fillColor = color("#180A0055");
    shadow.roundRect(-493, -870, 986, 1555, 95);
    shadow.fill();
    for (const [x, y, r, angle] of [
        [-463, 806, 29, 12],
        [460, 868, 21, -13],
    ]) {
        const star = uiNode(visual, "Sparkle").addComponent(Graphics);
        star.node.setPosition(x, y);
        star.node.angle = angle;
        star.fillColor = color("#FFE778");
        star.strokeColor = color("#EDA025");
        star.lineWidth = 3;
        star.moveTo(0, r);
        star.quadraticCurveTo(r / 5, r / 5, r, 0);
        star.quadraticCurveTo(r / 5, -r / 5, 0, -r);
        star.quadraticCurveTo(-r / 5, -r / 5, -r, 0);
        star.quadraticCurveTo(-r / 5, r / 5, 0, r);
        star.close();
        star.fill();
        star.stroke();
    }
    const panel = uiNode(visual, "GuidePanel", 1125, 1800);
    const mask = panel.addComponent(Mask);
    mask.type = Mask.Type.GRAPHICS_STENCIL;
    const shape = panel.getComponent(Graphics)!;
    shape.clear();
    shape.roundRect(-494, -839, 988, 1557, 92);
    shape.roundRect(-323, 603, 646, 186, 92);
    shape.circle(431, 760, 61);
    shape.fill();

    function section(name: string, x: number, y: number, w: number, h: number) {
        const frame = new SpriteFrame();
        frame.reset({
            texture,
            rect: new Rect(x, y, w, h),
            originalSize: new Size(w, h),
        });
        frame.packable = false;
        const sprite = picture(panel, name, frame, w, h);
        sprite.node.setPosition(x + w / 2 - 562.5, 1240 - y - h / 2);
        sprite.node.once(Node.EventType.NODE_DESTROYED, () => frame.destroy());
        return sprite;
    }
    let closing = false;
    function button(
        name: "Close" | "Confirm",
        x: number,
        y: number,
        w: number,
        h: number,
    ) {
        const sprite = section(name, x, y, w, h);
        // The source rectangles include the paper around the button artwork.
        const tint = uiNode(sprite.node, "PressedTint").addComponent(Graphics);
        tint.fillColor = color("#00000030");
        if (name === "Confirm") {
            tint.roundRect(-335, -86, 672, 172, 86);
        } else {
            tint.circle(3.5, 1.5, 61);
        }
        tint.fill();
        tint.node.active = false;
        const press = sprite.node.addComponent(ButtonPress);
        press.showPressed = (pressed) => {
            tint.node.active = pressed;
        };
        press.action = () => {
            if (closing) return;
            closing = true;
            Tween.stopAllByTarget(visual);
            tween(visual)
                .to(0.1, { scale: new Vec3(0.93, 0.93, 1) })
                .call(close)
                .start();
        };
    }
    section("Title", 68, 410, 854, 143);
    button("Close", 922, 410, 136, 143);
    section("RulesAndSteps", 68, 553, 990, 848);
    section("Pig", 68, 1401, 360, 320);
    section("Sheep", 428, 1401, 280, 320);
    section("Bear", 708, 1401, 350, 320);
    section("Sponsor", 68, 1721, 990, 105);
    section("LeftBorder", 68, 1826, 146, 206);
    button("Confirm", 214, 1826, 696, 206);
    section("RightBorder", 910, 1826, 148, 206);
    section("BottomBorder", 68, 2032, 990, 48);
    visual.setScale(0.9, 0.9, 1);
    tween(visual)
        .to(0.22, { scale: new Vec3(1, 1, 1) }, { easing: "backOut" })
        .start();
}
