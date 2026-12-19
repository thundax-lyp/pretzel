import {
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    Overflow,
    RichText,
    UITransform,
    VerticalTextAlignment,
} from "cc";
import {
    scaleFontSize as scaleByFontScale,
    SettingsStore,
} from "./settings-store.ts";

export const CREAM = new Color().fromHEX("#FAF7F2");
export const INK = new Color().fromHEX("#1F1F1F");
export const ORANGE = new Color().fromHEX("#FF7A00");
export const GREEN = new Color().fromHEX("#1AAD19");
export const BROWN = new Color().fromHEX("#5A4E45");
export const DARK = new Color().fromHEX("#3A3128");
export const WHITE = new Color().fromHEX("#FFFFFF");
export const BAR_BORDER = new Color().fromHEX("#E6D9C9");
export const DIVIDER = new Color().fromHEX("#E9DFD2");
export const PEACH = new Color().fromHEX("#FDF0DF");
export const FOG = new Color().fromHEX("#F6F0E7");
export const SKY = new Color().fromHEX("#EEF5FB");
export const SAND = new Color().fromHEX("#F6E3CB");
export const PALE_SAND = new Color().fromHEX("#EFE2D2");

export interface LabelOptions {
    bold?: boolean;
    lineHeight?: number;
    width?: number;
    height?: number;
    align?: HorizontalTextAlignment;
    overflow?: Overflow;
}

/** 当前字号档位相对大号（基准 1）的倍率。 */
export function getFontScale(): number {
    return new SettingsStore().getFontScale();
}

/** 按当前字号档位缩放设计稿字号，统一取整避免半像素字号发虚。 */
export function scaleFontSize(baseSize: number): number {
    return scaleByFontScale(baseSize, getFontScale());
}

export function addNode(
    parent: Node,
    name: string,
    w: number,
    h: number,
    x: number,
    y: number,
): Node {
    const node = new Node(name);
    node.setParent(parent);
    node.layer = parent.layer;
    node.addComponent(UITransform).setContentSize(w, h);
    node.setPosition(x, y);
    return node;
}

export function addGraphics(
    parent: Node,
    w: number,
    h: number,
    x: number,
    y: number,
): Graphics {
    return addNode(parent, "graphics", w, h, x, y).addComponent(Graphics);
}

export function addLabel(
    parent: Node,
    text: string,
    fontSize: number,
    color: Color,
    x: number,
    y: number,
    options?: LabelOptions,
): Label {
    const node = addNode(parent, "label", 0, 0, x, y);
    const label = node.addComponent(Label);
    const scale = getFontScale();
    const scaledFontSize = scaleByFontScale(fontSize, scale);
    label.string = text;
    label.fontSize = scaledFontSize;
    label.lineHeight =
        options?.lineHeight !== undefined
            ? scaleByFontScale(options.lineHeight, scale)
            : Math.round(scaledFontSize * 1.4);
    label.color = color;
    label.verticalAlign = VerticalTextAlignment.CENTER;
    if (options?.width !== undefined) {
        label.overflow = options.overflow ?? Overflow.SHRINK;
        label.horizontalAlign = options.align ?? HorizontalTextAlignment.LEFT;
        node.getComponent(UITransform)?.setContentSize(
            options.width,
            options.height ?? label.lineHeight,
        );
    } else {
        label.horizontalAlign = HorizontalTextAlignment.CENTER;
    }
    if (options?.bold === true) label.isBold = true;
    return label;
}

export function addTitle(
    parent: Node,
    x: number,
    y: number,
    fontSize: number,
): RichText {
    const node = addNode(parent, "title", 0, 0, x, y);
    const rich = node.addComponent(RichText);
    const scaledFontSize = scaleFontSize(fontSize);
    rich.string =
        "<b><color=#FF7A00>都来</color><color=#1F1F1F>动动脑</color></b>";
    rich.fontSize = scaledFontSize;
    rich.lineHeight = Math.round(scaledFontSize * 1.15);
    return rich;
}

export function addPressFeedback(node: Node, onPress?: () => void): void {
    node.on(Node.EventType.TOUCH_START, () => node.setScale(0.95, 0.95, 1));
    const restore = (): void => node.setScale(1, 1, 1);
    node.on(Node.EventType.TOUCH_END, () => {
        restore();
        onPress?.();
    });
    node.on(Node.EventType.TOUCH_CANCEL, restore);
}

export interface ButtonOptions {
    radius: number;
    fill: Color;
    stroke?: Color;
    strokeWidth?: number;
    onPress?: () => void;
}

export function addButton(
    parent: Node,
    name: string,
    w: number,
    h: number,
    x: number,
    y: number,
    options: ButtonOptions,
): Node {
    const node = addNode(parent, name, w, h, x, y);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = options.fill;
    if (options.stroke !== undefined) {
        graphics.strokeColor = options.stroke;
        graphics.lineWidth = options.strokeWidth ?? 2;
    }
    graphics.roundRect(-w / 2, -h / 2, w, h, options.radius);
    graphics.fill();
    if (options.stroke !== undefined) graphics.stroke();
    addPressFeedback(node, options.onPress);
    return node;
}
