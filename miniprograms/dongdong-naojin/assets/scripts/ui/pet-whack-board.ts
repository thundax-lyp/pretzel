import {
    Color,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    Sprite,
    SpriteFrame,
    Tween,
    UIOpacity,
    Vec3,
    tween,
} from "cc";
import { addLabel, addNode, INK } from "./ui-builder.ts";
import { PET_WHACK_TARGET_HITS } from "../mini-games/pet-whack/pet-whack-setup.ts";
import { PetWhackGame } from "../mini-games/pet-whack/pet-whack-game.ts";

const CELL_SIZE = 204;
const CELL_STEP = 229;
const CELL_X = [-CELL_STEP, 0, CELL_STEP];
const CELL_Y = [-5, -234, -463];
const HOLE_RADIUS = 92;
const AVATAR_MAX = 150;
const HINT_Y = 268;
const PROGRESS_Y = 210;
const PENALTY_Y = 112;
const POP_OFFSET = 24;
const POP_SECONDS = 0.14;
const SINK_SECONDS = 0.12;

const CELL_FILL = new Color().fromHEX("#FFFDFA");
const CELL_BORDER = new Color().fromHEX("#EFE3D2");
const HOLE_FILL = new Color().fromHEX("#F2E7D6");
const HOLE_BORDER = new Color().fromHEX("#E4D5C0");
const HIT_COLOR = new Color().fromHEX("#1AAD19");
const MISS_COLOR = new Color().fromHEX("#D4442F");
const EMPTY_RING = new Color().fromHEX("#D8CCBB");
const PROGRESS_COLOR = new Color().fromHEX("#B26B00");

interface CellRef {
    node: Node;
    animal: Node;
    sprite: Sprite;
    opacity: UIOpacity;
    mark: Label;
    float: Label;
    rippleNode: Node;
    ripple: Graphics;
    rippleOpacity: UIOpacity;
    renderedId: string | null;
    renderToken: number;
    popTween: Tween<Node> | null;
    fadeTween: Tween<UIOpacity> | null;
    markTimer: ReturnType<typeof setTimeout> | null;
}

export interface PetWhackBoardCallbacks {
    onSolved: () => void;
    /** 误拍时通知页面闪烁计时数字。 */
    onPenalty: () => void;
}

export class PetWhackBoard {
    private readonly game: PetWhackGame;
    private readonly frames: ReadonlyMap<string, SpriteFrame>;
    private readonly callbacks: PetWhackBoardCallbacks;
    private readonly cells: CellRef[] = [];
    private progressLabel: Label | null = null;
    private penaltyLabel: Label | null = null;
    private penaltyTimer: ReturnType<typeof setTimeout> | null = null;
    private solvedTimer: ReturnType<typeof setTimeout> | null = null;
    private disposed = false;

    constructor(
        parent: Node,
        game: PetWhackGame,
        frames: ReadonlyMap<string, SpriteFrame>,
        callbacks: PetWhackBoardCallbacks,
    ) {
        this.game = game;
        this.frames = frames;
        this.callbacks = callbacks;
        this.build(parent);
    }

    dispose(): void {
        this.disposed = true;
        if (this.penaltyTimer !== null) clearTimeout(this.penaltyTimer);
        if (this.solvedTimer !== null) clearTimeout(this.solvedTimer);
        this.penaltyTimer = null;
        this.solvedTimer = null;
        this.cells.forEach((cell) => {
            if (cell.markTimer !== null) clearTimeout(cell.markTimer);
            cell.popTween?.stop();
            cell.fadeTween?.stop();
            Tween.stopAllByTarget(cell.animal);
            Tween.stopAllByTarget(cell.opacity);
            Tween.stopAllByTarget(cell.rippleNode);
            Tween.stopAllByTarget(cell.rippleOpacity);
        });
    }

    update(): void {
        if (this.disposed) return;
        this.cells.forEach((cell, hole) => this.renderCell(cell, hole));
    }

    private build(parent: Node): void {
        addLabel(parent, "只拍温顺的小动物，会咬人的别拍", 36, INK, 0, HINT_Y, {
            width: 660,
            align: HorizontalTextAlignment.CENTER,
        });
        this.progressLabel = addLabel(
            parent,
            `已拍中 0 / ${PET_WHACK_TARGET_HITS}`,
            36,
            PROGRESS_COLOR,
            0,
            PROGRESS_Y,
            { bold: true },
        );
        for (let hole = 0; hole < 9; hole += 1) {
            this.cells.push(this.createCell(parent, hole));
        }
        this.penaltyLabel = addLabel(
            parent,
            "−5 秒",
            76,
            MISS_COLOR,
            0,
            PENALTY_Y,
            { bold: true },
        );
        this.penaltyLabel.node.active = false;
        this.renderProgress();
    }

    private createCell(parent: Node, hole: number): CellRef {
        const row = Math.floor(hole / 3);
        const column = hole % 3;
        const node = addNode(
            parent,
            `hole-${hole}`,
            CELL_SIZE,
            CELL_SIZE,
            CELL_X[column] ?? 0,
            CELL_Y[row] ?? 0,
        );
        const graphics = node.addComponent(Graphics);
        graphics.fillColor = CELL_FILL;
        graphics.strokeColor = CELL_BORDER;
        graphics.lineWidth = 3;
        graphics.roundRect(
            -CELL_SIZE / 2,
            -CELL_SIZE / 2,
            CELL_SIZE,
            CELL_SIZE,
            32,
        );
        graphics.fill();
        graphics.stroke();
        graphics.fillColor = HOLE_FILL;
        graphics.strokeColor = HOLE_BORDER;
        graphics.lineWidth = 3;
        graphics.circle(0, -6, HOLE_RADIUS);
        graphics.fill();
        graphics.stroke();

        const rippleNode = addNode(node, `ripple-${hole}`, 0, 0, 0, -6);
        rippleNode.active = false;
        const ripple = rippleNode.addComponent(Graphics);
        const rippleOpacity = rippleNode.addComponent(UIOpacity);

        const animal = addNode(
            node,
            `animal-${hole}`,
            AVATAR_MAX,
            AVATAR_MAX,
            0,
            0,
        );
        animal.active = false;
        const sprite = animal.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        const opacity = animal.addComponent(UIOpacity);

        const mark = addLabel(
            node,
            "",
            60,
            HIT_COLOR,
            CELL_SIZE / 2 - 44,
            CELL_SIZE / 2 - 44,
            { bold: true },
        );
        mark.node.active = false;
        const float = addLabel(
            node,
            "",
            42,
            HIT_COLOR,
            0,
            -CELL_SIZE / 2 + 30,
            {
                bold: true,
            },
        );
        float.node.active = false;

        node.on(Node.EventType.TOUCH_END, () => this.handleTap(hole));

        return {
            node,
            animal,
            sprite,
            opacity,
            mark,
            float,
            rippleNode,
            ripple,
            rippleOpacity,
            renderedId: null,
            renderToken: 0,
            popTween: null,
            fadeTween: null,
            markTimer: null,
        };
    }

    private handleTap(hole: number): void {
        if (this.disposed) return;
        const cell = this.cells[hole];
        if (cell === undefined) return;
        const outcome = this.game.tap(hole);
        if (outcome === "ignored") return;
        if (outcome === "empty") {
            this.pulseRipple(cell, EMPTY_RING);
            return;
        }
        const hit = outcome !== "wrong";
        const color = hit ? HIT_COLOR : MISS_COLOR;
        this.showMark(cell, hit ? "✓" : "✗", color);
        this.showFloat(cell, hit ? "+1" : "−5 秒", color);
        if (!hit) {
            this.showPenalty();
            this.callbacks.onPenalty();
        }
        this.renderProgress();
        if (outcome === "solved") {
            this.solvedTimer = setTimeout(() => {
                this.solvedTimer = null;
                if (!this.disposed) this.callbacks.onSolved();
            }, 500);
        }
    }

    private renderCell(cell: CellRef, hole: number): void {
        const animal = this.game.getAnimalAt(hole);
        const animalId = animal?.animalId ?? null;
        if (cell.renderedId === animalId) return;
        cell.renderedId = animalId;
        cell.renderToken += 1;
        cell.popTween?.stop();
        cell.fadeTween?.stop();
        cell.popTween = null;
        cell.fadeTween = null;
        if (animalId === null) {
            this.sink(cell, cell.renderToken);
            return;
        }
        const frame = this.frames.get(animalId);
        if (frame === undefined) {
            this.sink(cell, cell.renderToken);
            return;
        }
        cell.sprite.spriteFrame = frame;
        cell.animal.active = true;
        cell.animal.setPosition(0, -POP_OFFSET, 0);
        cell.opacity.opacity = 0;
        cell.popTween = tween(cell.animal)
            .to(
                POP_SECONDS,
                { position: new Vec3(0, 0, 0) },
                { easing: "quadOut" },
            )
            .start();
        cell.fadeTween = tween(cell.opacity)
            .to(POP_SECONDS, { opacity: 255 })
            .start();
    }

    private sink(cell: CellRef, token: number): void {
        if (!cell.animal.active) return;
        cell.popTween = tween(cell.animal)
            .to(
                SINK_SECONDS,
                { position: new Vec3(0, -POP_OFFSET, 0) },
                { easing: "quadIn" },
            )
            .call(() => {
                if (this.disposed || cell.renderToken !== token) return;
                cell.animal.active = false;
            })
            .start();
        cell.fadeTween = tween(cell.opacity)
            .to(SINK_SECONDS, { opacity: 0 })
            .start();
    }

    private showMark(cell: CellRef, text: string, color: Color): void {
        cell.mark.string = text;
        cell.mark.color = color;
        cell.mark.node.active = true;
        if (cell.markTimer !== null) clearTimeout(cell.markTimer);
        cell.markTimer = setTimeout(() => {
            cell.markTimer = null;
            if (!this.disposed) cell.mark.node.active = false;
        }, 480);
    }

    private showFloat(cell: CellRef, text: string, color: Color): void {
        const node = cell.float.node;
        const opacity =
            node.getComponent(UIOpacity) ?? node.addComponent(UIOpacity);
        Tween.stopAllByTarget(node);
        Tween.stopAllByTarget(opacity);
        cell.float.string = text;
        cell.float.color = color;
        node.active = true;
        node.setPosition(0, -CELL_SIZE / 2 + 30);
        opacity.opacity = 255;
        tween(node)
            .to(0.5, { position: new Vec3(0, -CELL_SIZE / 2 + 92, 0) })
            .start();
        tween(opacity).to(0.5, { opacity: 0 }).start();
    }

    private pulseRipple(cell: CellRef, color: Color): void {
        Tween.stopAllByTarget(cell.rippleNode);
        Tween.stopAllByTarget(cell.rippleOpacity);
        cell.ripple.clear();
        cell.ripple.strokeColor = color;
        cell.ripple.lineWidth = 4;
        cell.ripple.circle(0, 0, 34);
        cell.ripple.stroke();
        cell.rippleNode.active = true;
        cell.rippleNode.setScale(1, 1, 1);
        cell.rippleOpacity.opacity = 200;
        tween(cell.rippleNode)
            .to(0.2, { scale: new Vec3(2.4, 2.4, 1) })
            .call(() => {
                if (!this.disposed) cell.rippleNode.active = false;
            })
            .start();
        tween(cell.rippleOpacity).to(0.2, { opacity: 0 }).start();
    }

    private showPenalty(): void {
        const label = this.penaltyLabel;
        if (label === null) return;
        label.node.active = true;
        label.node.setScale(1, 1, 1);
        Tween.stopAllByTarget(label.node);
        tween(label.node)
            .to(0.12, { scale: new Vec3(1.12, 1.12, 1) })
            .to(0.12, { scale: new Vec3(1, 1, 1) })
            .start();
        if (this.penaltyTimer !== null) clearTimeout(this.penaltyTimer);
        this.penaltyTimer = setTimeout(() => {
            this.penaltyTimer = null;
            if (!this.disposed) label.node.active = false;
        }, 600);
    }

    private renderProgress(): void {
        if (this.progressLabel === null) return;
        const hits = Math.min(this.game.getHits(), PET_WHACK_TARGET_HITS);
        const text = `已拍中 ${hits} / ${PET_WHACK_TARGET_HITS}`;
        if (this.progressLabel.string === text) return;
        this.progressLabel.string = text;
        if (hits <= 0 || this.disposed) return;
        const node = this.progressLabel.node;
        Tween.stopAllByTarget(node);
        node.setScale(1, 1, 1);
        tween(node)
            .to(0.1, { scale: new Vec3(1.15, 1.15, 1) })
            .to(0.12, { scale: new Vec3(1, 1, 1) })
            .start();
    }
}
