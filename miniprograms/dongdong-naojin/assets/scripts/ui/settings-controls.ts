import {
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    UITransform,
    Vec3,
} from "cc";
import type { EventTouch } from "cc";
import {
    addButton,
    addGraphics,
    addLabel,
    addNode,
    addPressFeedback,
    BAR_BORDER,
    CREAM,
    INK,
    ORANGE,
    scaleFontSize,
    WHITE,
} from "./ui-builder.ts";
import type { FontSizeLevel } from "./settings-store.ts";

const MUTED = new Color().fromHEX("#6B5E52");
const VOLUME_STEP = 5;
const FONT_OPTIONS: { level: FontSizeLevel; text: string }[] = [
    { level: "small", text: "小" },
    { level: "medium", text: "中" },
    { level: "large", text: "大" },
];

export interface VolumeRowOptions {
    title: string;
    labelY: number;
    sliderY: number;
    initial: number;
    contentHalf: number;
    trackWidth: number;
    trackHeight: number;
    trackColor: Color;
    knobRadius: number;
    knobStrokeWidth: number;
    labelFontSize: number;
    valueFontSize: number;
    /** 数值每次变化时立即回调，拖动过程中也会持续触发 */
    onChange: (value: number) => void;
}

export function addVolumeRow(parent: Node, options: VolumeRowOptions): void {
    const half = options.trackWidth / 2;
    const trackHeight = options.trackHeight;
    addLabel(
        parent,
        options.title,
        options.labelFontSize,
        INK,
        -options.contentHalf + 100,
        options.labelY,
        {
            width: 200,
        },
    );
    const valueLabel = addLabel(
        parent,
        `${options.initial}`,
        options.valueFontSize,
        MUTED,
        options.contentHalf - 50,
        options.labelY,
        { width: 100, align: HorizontalTextAlignment.RIGHT },
    );

    const track = addNode(
        parent,
        "volume-track",
        options.trackWidth,
        100,
        0,
        options.sliderY,
    );
    const trackGraphics = track.addComponent(Graphics);
    const knob = addNode(
        track,
        "knob",
        options.knobRadius * 2,
        options.knobRadius * 2,
        0,
        0,
    );
    const knobGraphics = knob.addComponent(Graphics);
    knobGraphics.fillColor = WHITE;
    knobGraphics.circle(0, 0, options.knobRadius);
    knobGraphics.fill();
    knobGraphics.strokeColor = ORANGE;
    knobGraphics.lineWidth = options.knobStrokeWidth;
    knobGraphics.circle(0, 0, options.knobRadius - options.knobStrokeWidth / 2);
    knobGraphics.stroke();

    let value = options.initial;
    const render = (next: number, notify: boolean): void => {
        const changed = next !== value;
        value = next;
        valueLabel.string = `${next}`;
        const ratio = next / 100;
        trackGraphics.clear();
        trackGraphics.fillColor = options.trackColor;
        trackGraphics.roundRect(
            -half,
            -trackHeight / 2,
            options.trackWidth,
            trackHeight,
            trackHeight / 2,
        );
        trackGraphics.fill();
        if (next > 0) {
            trackGraphics.fillColor = ORANGE;
            trackGraphics.roundRect(
                -half,
                -trackHeight / 2,
                Math.max(options.trackWidth * ratio, trackHeight),
                trackHeight,
                trackHeight / 2,
            );
            trackGraphics.fill();
        }
        knob.setPosition(-half + options.trackWidth * ratio, 0, 0);
        if (notify && changed) options.onChange(next);
    };

    const transform = track.getComponent(UITransform);
    const applyTouch = (event: EventTouch): void => {
        if (transform === null) return;
        const point = event.getUILocation();
        const local = transform.convertToNodeSpaceAR(
            new Vec3(point.x, point.y, 0),
        );
        const ratio = Math.max(
            0,
            Math.min(1, (local.x + half) / options.trackWidth),
        );
        render(Math.round(ratio * 100), true);
    };
    track.on(Node.EventType.TOUCH_START, applyTouch);
    track.on(Node.EventType.TOUCH_MOVE, applyTouch);

    addStepButton(parent, -half - 62, options.sliderY, "minus", () =>
        render(Math.max(0, value - VOLUME_STEP), true),
    );
    addStepButton(parent, half + 62, options.sliderY, "plus", () =>
        render(Math.min(100, value + VOLUME_STEP), true),
    );

    render(options.initial, false);
}

function addStepButton(
    parent: Node,
    x: number,
    y: number,
    kind: "minus" | "plus",
    onPress: () => void,
): void {
    const button = addButton(parent, `${kind}-button`, 100, 100, x, y, {
        radius: 50,
        fill: CREAM,
        stroke: BAR_BORDER,
        strokeWidth: 2,
        onPress,
    });
    const icon = addGraphics(button, 38, 38, 0, 0);
    icon.fillColor = INK;
    icon.roundRect(-19, -2.5, 38, 5, 3);
    icon.fill();
    if (kind === "plus") {
        icon.roundRect(-2.5, -19, 5, 38, 3);
        icon.fill();
    }
}

export interface FontSegmentedOptions {
    y: number;
    width: number;
    height: number;
    radius: number;
    background: Color;
    pillFill: Color;
    pillRadius: number;
    itemInsetX: number;
    pillInsetX: number;
    pillInsetY: number;
    activeTextColor: Color;
    inactiveTextColor: Color;
    activeFontSize: number;
    inactiveFontSize: number;
    active: FontSizeLevel;
    onChange: (level: FontSizeLevel) => void;
}

export function addFontSegmented(
    parent: Node,
    options: FontSegmentedOptions,
): void {
    const control = addGraphics(
        parent,
        options.width,
        options.height,
        0,
        options.y,
    );
    control.fillColor = options.background;
    control.roundRect(
        -options.width / 2,
        -options.height / 2,
        options.width,
        options.height,
        options.radius,
    );
    control.fill();

    const itemWidth =
        (options.width - options.itemInsetX * 2) / FONT_OPTIONS.length;
    const itemHeight = options.height;
    const pillWidth = itemWidth - options.pillInsetX * 2;
    const pillHeight = itemHeight - options.pillInsetY * 2;

    const itemGraphics: Graphics[] = [];
    const itemLabels: Label[] = [];
    let current = options.active;

    const refresh = (): void => {
        FONT_OPTIONS.forEach((option, index) => {
            const active = option.level === current;
            const graphics = itemGraphics[index];
            graphics.clear();
            if (active) {
                graphics.fillColor = options.pillFill;
                graphics.roundRect(
                    -pillWidth / 2,
                    -pillHeight / 2,
                    pillWidth,
                    pillHeight,
                    options.pillRadius,
                );
                graphics.fill();
            }
            const label = itemLabels[index];
            label.color = active
                ? options.activeTextColor
                : options.inactiveTextColor;
            const fontSize = scaleFontSize(
                active ? options.activeFontSize : options.inactiveFontSize,
            );
            label.fontSize = fontSize;
            label.lineHeight = Math.round(fontSize * 1.4);
            label.isBold = active;
        });
    };

    FONT_OPTIONS.forEach((option, index) => {
        const item = addNode(
            parent,
            `font-option-${option.level}`,
            itemWidth,
            itemHeight,
            (index - 1) * itemWidth,
            options.y,
        );
        itemGraphics.push(item.addComponent(Graphics));
        itemLabels.push(
            addLabel(
                item,
                option.text,
                options.inactiveFontSize,
                options.inactiveTextColor,
                0,
                0,
            ),
        );
        addPressFeedback(item, () => {
            if (current === option.level) return;
            current = option.level;
            refresh();
            options.onChange(option.level);
        });
    });

    refresh();
}
