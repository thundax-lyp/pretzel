import { Graphics, UITransform, Node, Vec3, type SpriteFrame } from "cc";
import type { ZooArtwork } from "../services/artwork";
import { ButtonPress } from "../ui/button-press";
import { Dialog } from "../ui/dialog";
import { color, picture, uiNode } from "../ui/nodes";

export class HomeCollectionDialog extends Dialog {
    constructor(
        layer: Node,
        art: ZooArtwork["home"],
        renderContent: (body: Node, width: number) => void,
        help: () => void,
        back: () => void,
    ) {
        super(layer, {
            frame: art.settings[0],
            titleBoard: art.settings[1],
            titleImage: art.collectionTitle,
            content: renderContent,
            actionOffsetDown: 16,
            leadingAction: { image: art.collectionHelp, onPress: help },
            actions: [{ image: art.rankingButtons.back, onPress: back }],
        });
    }
}

export function showCollectionHelp(
    layer: Node,
    artwork: Node,
    button: Node,
    preview: SpriteFrame,
    dismiss: () => void,
): Node {
    const width = 478;
    const inset = 12;
    const imageWidth = width - 2 * inset;
    const size = preview.originalSize;
    const imageHeight = (imageWidth * size.height) / size.width;
    const height = imageHeight + 2 * inset;
    const tailWidth = 38;
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    const radius = 24;
    const help = uiNode(layer, "CollectionHelp");
    const shade = uiNode(help, "HelpBackdrop").addComponent(Graphics);
    shade.fillColor = color("#00000099");

    const panel = uiNode(help, "HelpBubble", width, height);
    const bubble = panel.addComponent(Graphics);
    bubble.fillColor = color("#F8FCFF");
    bubble.strokeColor = color("#078FC5");
    bubble.lineWidth = 4;
    picture(panel, "GiftPreview", preview, imageWidth, imageHeight);

    const closeArea = uiNode(help, "HelpCloseArea");
    const press = closeArea.addComponent(ButtonPress);
    press.action = dismiss;
    press.showPressed = () => {};

    const artworkTransform = artwork.getComponent(UITransform)!;
    const bounds = (node: Node) => {
        const transform = node.getComponent(UITransform)!;
        const corner = (sign: number) =>
            artworkTransform.convertToNodeSpaceAR(
                transform.convertToWorldSpaceAR(
                    new Vec3(
                        (sign * transform.width) / 2,
                        (sign * transform.height) / 2,
                    ),
                ),
            );
        return [corner(-1), corner(1)] as const;
    };
    const layout = () => {
        help.setWorldPosition(artwork.worldPosition);
        help.setWorldScale(artwork.worldScale);
        const [min, max] = bounds(layer);
        closeArea.setPosition((min.x + max.x) / 2, (min.y + max.y) / 2);
        closeArea
            .getComponent(UITransform)!
            .setContentSize(max.x - min.x, max.y - min.y);
        const [targetMin, targetMax] = bounds(button);
        const regions = [
            [min.x, min.y, targetMin.x, max.y],
            [targetMax.x, min.y, max.x, max.y],
            [targetMin.x, min.y, targetMax.x, targetMin.y],
            [targetMin.x, targetMax.y, targetMax.x, max.y],
        ];
        shade.clear();
        for (const [left, bottom, right, top] of regions) {
            shade.rect(left, bottom, right - left, top - bottom);
        }
        const cornerRadius = 18;
        for (const xSign of [-1, 1]) {
            for (const ySign of [-1, 1]) {
                const x = xSign < 0 ? targetMin.x : targetMax.x;
                const y = ySign < 0 ? targetMin.y : targetMax.y;
                shade.moveTo(x, y);
                shade.lineTo(x - xSign * cornerRadius, y);
                shade.quadraticCurveTo(x, y, x, y - ySign * cornerRadius);
                shade.close();
            }
        }
        shade.fill();

        const targetY = (targetMin.y + targetMax.y) / 2;
        const centerLimit = artworkTransform.height / 2 - halfHeight;
        const centerY = Math.max(-centerLimit, Math.min(centerLimit, targetY));
        panel.setPosition(targetMin.x - 6 - tailWidth - halfWidth, centerY);
        const tailY = targetY - centerY;
        bubble.clear();
        bubble.moveTo(-halfWidth + radius, -halfHeight);
        bubble.lineTo(halfWidth - radius, -halfHeight);
        bubble.quadraticCurveTo(
            halfWidth,
            -halfHeight,
            halfWidth,
            -halfHeight + radius,
        );
        bubble.lineTo(halfWidth, tailY - 22);
        bubble.lineTo(halfWidth + tailWidth, tailY);
        bubble.lineTo(halfWidth, tailY + 22);
        bubble.lineTo(halfWidth, halfHeight - radius);
        bubble.quadraticCurveTo(
            halfWidth,
            halfHeight,
            halfWidth - radius,
            halfHeight,
        );
        bubble.lineTo(-halfWidth + radius, halfHeight);
        bubble.quadraticCurveTo(
            -halfWidth,
            halfHeight,
            -halfWidth,
            halfHeight - radius,
        );
        bubble.lineTo(-halfWidth, -halfHeight + radius);
        bubble.quadraticCurveTo(
            -halfWidth,
            -halfHeight,
            -halfWidth + radius,
            -halfHeight,
        );
        bubble.close();
        bubble.fill();
        bubble.stroke();
    };
    const body = artwork.parent!;
    layer.on(Node.EventType.SIZE_CHANGED, layout);
    body.on(Node.EventType.SIZE_CHANGED, layout);
    help.once(Node.EventType.NODE_DESTROYED, () => {
        layer.off(Node.EventType.SIZE_CHANGED, layout);
        body.off(Node.EventType.SIZE_CHANGED, layout);
    });
    layout();

    return help;
}
