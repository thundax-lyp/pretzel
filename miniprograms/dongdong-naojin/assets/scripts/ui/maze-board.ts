import { Color, EventTouch, Graphics, Node, UITransform, Vec3 } from "cc";
import { addGraphics, addNode, WHITE } from "./ui-builder.ts";
import { MazeGame } from "../mini-games/maze/maze-game.ts";
import { type Maze, type MazeCell } from "../mini-games/maze/maze.ts";
import {
    getMazeCellPosition,
    getMazeCorridorWidth,
    getMazeSpacing,
    MAZE_CARD_HEIGHT,
    MAZE_CARD_WIDTH,
    MAZE_CARD_Y,
    MAZE_GRID_HALF,
    MAZE_GRID_TOP,
    MAZE_STATUS_CARD_HEIGHT,
    MAZE_STATUS_CARD_WIDTH,
    MAZE_STATUS_CARD_Y,
} from "./maze-layout.ts";

const CARD_BG = new Color().fromHEX("#EFDFC6");
const CARD_BORDER = new Color().fromHEX("#E3CFAF");
const CORRIDOR = new Color().fromHEX("#FFFDF9");
const ORANGE = new Color().fromHEX("#FF7A00");
const SKIN = new Color().fromHEX("#FFD9B4");
const HAIR = new Color().fromHEX("#B3AAA0");
const FACE = new Color().fromHEX("#3A3330");
const HOUSE = new Color().fromHEX("#2E9E5B");

export interface MazeBoardCallbacks {
    onSolved: () => void;
}

export class MazeBoard {
    private readonly game: MazeGame;
    private readonly callbacks: MazeBoardCallbacks;
    private readonly maze: Maze;
    private readonly spacing: number;
    private pathGraphics: Graphics | null = null;
    private card: Node | null = null;
    private path: MazeCell[] = [{ x: 0, y: 0 }];
    private tracking = false;
    private disposed = false;

    constructor(parent: Node, game: MazeGame, callbacks: MazeBoardCallbacks) {
        this.game = game;
        this.callbacks = callbacks;
        const maze = game.getMaze();
        if (maze === null) throw new Error("maze not loaded");
        this.maze = maze;
        this.spacing = getMazeSpacing(maze.size);
        this.build(parent);
    }

    dispose(): void {
        this.disposed = true;
    }

    private cellPosition(cell: MazeCell): { x: number; y: number } {
        return getMazeCellPosition(this.maze.size, cell);
    }

    private build(parent: Node): void {
        const card = addNode(
            parent,
            "maze-card",
            MAZE_CARD_WIDTH,
            MAZE_CARD_HEIGHT,
            0,
            MAZE_CARD_Y,
        );
        const cardGraphics = card.addComponent(Graphics);
        cardGraphics.fillColor = CARD_BG;
        cardGraphics.strokeColor = CARD_BORDER;
        cardGraphics.lineWidth = 2;
        cardGraphics.roundRect(
            -MAZE_CARD_WIDTH / 2,
            -MAZE_CARD_HEIGHT / 2,
            MAZE_CARD_WIDTH,
            MAZE_CARD_HEIGHT,
            28,
        );
        cardGraphics.fill();
        cardGraphics.stroke();
        this.card = card;

        const corridor = addGraphics(card, 0, 0, 0, 0);
        this.drawCorridors(corridor);

        this.pathGraphics = addGraphics(card, 0, 0, 0, 0);
        this.drawPath();

        const icons = addGraphics(card, 0, 0, 0, 0);
        this.drawStart(icons);
        this.drawHouse(icons);

        const status = addNode(
            parent,
            "maze-status",
            MAZE_STATUS_CARD_WIDTH,
            MAZE_STATUS_CARD_HEIGHT,
            0,
            MAZE_STATUS_CARD_Y,
        );
        const statusGraphics = status.addComponent(Graphics);
        statusGraphics.fillColor = WHITE;
        statusGraphics.strokeColor = CARD_BORDER;
        statusGraphics.lineWidth = 2;
        statusGraphics.roundRect(
            -MAZE_STATUS_CARD_WIDTH / 2,
            -MAZE_STATUS_CARD_HEIGHT / 2,
            MAZE_STATUS_CARD_WIDTH,
            MAZE_STATUS_CARD_HEIGHT,
            24,
        );
        statusGraphics.fill();
        statusGraphics.stroke();

        card.on(Node.EventType.TOUCH_START, (event: EventTouch) =>
            this.handleStart(event),
        );
        card.on(Node.EventType.TOUCH_MOVE, (event: EventTouch) =>
            this.handleMove(event),
        );
        card.on(Node.EventType.TOUCH_END, () => this.handleRelease());
        card.on(Node.EventType.TOUCH_CANCEL, () => this.handleRelease());
    }

    private drawCorridors(graphics: Graphics): void {
        graphics.strokeColor = CORRIDOR;
        graphics.lineWidth = getMazeCorridorWidth(this.maze.size);
        graphics.lineCap = Graphics.LineCap.ROUND;
        graphics.lineJoin = Graphics.LineJoin.ROUND;
        for (let y = 0; y < this.maze.size; y += 1) {
            for (let x = 0; x < this.maze.size; x += 1) {
                const from = this.cellPosition({ x, y });
                if (this.maze.right[y][x]) {
                    const to = this.cellPosition({ x: x + 1, y });
                    graphics.moveTo(from.x, from.y);
                    graphics.lineTo(to.x, to.y);
                }
                if (this.maze.down[y][x]) {
                    const to = this.cellPosition({ x, y: y + 1 });
                    graphics.moveTo(from.x, from.y);
                    graphics.lineTo(to.x, to.y);
                }
            }
        }
        graphics.stroke();
    }

    private drawPath(): void {
        const graphics = this.pathGraphics;
        if (graphics === null) return;
        graphics.clear();
        if (this.path.length < 2) return;
        graphics.strokeColor = ORANGE;
        graphics.lineWidth = 14;
        graphics.lineCap = Graphics.LineCap.ROUND;
        graphics.lineJoin = Graphics.LineJoin.ROUND;
        const start = this.cellPosition(this.path[0]);
        graphics.moveTo(start.x, start.y);
        this.path.slice(1).forEach((cell) => {
            const point = this.cellPosition(cell);
            graphics.lineTo(point.x, point.y);
        });
        graphics.stroke();
    }

    private drawStart(graphics: Graphics): void {
        const center = this.cellPosition({ x: 0, y: 0 });
        graphics.fillColor = WHITE;
        graphics.circle(center.x, center.y, 30);
        graphics.fill();
        graphics.fillColor = SKIN;
        graphics.circle(center.x, center.y, 26);
        graphics.fill();
        graphics.strokeColor = HAIR;
        graphics.lineWidth = 11;
        graphics.lineCap = Graphics.LineCap.ROUND;
        graphics.arc(center.x, center.y, 26, 0, Math.PI, false);
        graphics.stroke();
        graphics.fillColor = FACE;
        graphics.circle(center.x - 10, center.y + 5, 3.5);
        graphics.circle(center.x + 10, center.y + 5, 3.5);
        graphics.fill();
        graphics.strokeColor = FACE;
        graphics.lineWidth = 3;
        graphics.moveTo(center.x - 9, center.y - 10);
        graphics.quadraticCurveTo(
            center.x,
            center.y - 18,
            center.x + 9,
            center.y - 10,
        );
        graphics.stroke();
        graphics.strokeColor = ORANGE;
        graphics.lineWidth = 4;
        graphics.circle(center.x, center.y, 30);
        graphics.stroke();
    }

    private drawHouse(graphics: Graphics): void {
        const center = this.cellPosition({
            x: this.maze.size - 1,
            y: this.maze.size - 1,
        });
        graphics.fillColor = HOUSE;
        graphics.moveTo(center.x - 37, center.y + 8);
        graphics.lineTo(center.x, center.y + 40);
        graphics.lineTo(center.x + 37, center.y + 8);
        graphics.close();
        graphics.fill();
        graphics.rect(center.x - 27, center.y - 36, 54, 44);
        graphics.fill();
        graphics.rect(center.x + 3, center.y + 40, 4, 14);
        graphics.fill();
        graphics.fillColor = WHITE;
        graphics.rect(center.x - 9, center.y - 36, 18, 28);
        graphics.fill();
    }

    private handleStart(event: EventTouch): void {
        if (this.disposed || this.game.isSolved()) return;
        const local = this.toLocal(event);
        const start = this.cellPosition({ x: 0, y: 0 });
        if (Math.hypot(local.x - start.x, local.y - start.y) > this.spacing)
            return;
        this.tracking = true;
        this.path = [{ x: 0, y: 0 }];
        this.game.reset();
        this.drawPath();
    }

    private handleMove(event: EventTouch): void {
        if (this.disposed || !this.tracking || this.game.isSolved()) return;
        const local = this.toLocal(event);
        const cell = this.nearestCell(local);
        const position = this.game.getPosition();
        if (cell.x === position.x && cell.y === position.y) return;
        const outcome = this.game.moveTo(cell.x, cell.y);
        if (outcome === "moved" || outcome === "reached") {
            this.path.push(cell);
            this.drawPath();
            if (outcome === "reached") {
                this.tracking = false;
                this.callbacks.onSolved();
            }
        }
    }

    private handleRelease(): void {
        if (this.disposed || !this.tracking) return;
        this.tracking = false;
        if (this.game.isSolved()) return;
        this.game.reset();
        this.path = [{ x: 0, y: 0 }];
        this.drawPath();
    }

    private nearestCell(local: { x: number; y: number }): MazeCell {
        const size = this.maze.size;
        const x = Math.max(
            0,
            Math.min(
                size - 1,
                Math.round((local.x + MAZE_GRID_HALF) / this.spacing),
            ),
        );
        const y = Math.max(
            0,
            Math.min(
                size - 1,
                Math.round((MAZE_GRID_TOP - local.y) / this.spacing),
            ),
        );
        return { x, y };
    }

    private toLocal(event: EventTouch): { x: number; y: number } {
        const card = this.card;
        if (card === null) return { x: 0, y: 0 };
        const transform = card.getComponent(UITransform);
        if (transform === null) return { x: 0, y: 0 };
        const location = event.getUILocation();
        const local = transform.convertToNodeSpaceAR(
            new Vec3(location.x, location.y, 0),
        );
        return { x: local.x, y: local.y };
    }
}
