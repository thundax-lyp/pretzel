import {
    boards,
    initialState,
    maxSize,
    update,
    type Action,
    type State,
} from "../../shared/talebound-solver/model.js";
import {
    BoardStroke,
    type BoardRect,
} from "../../shared/talebound-solver/board-stroke.js";
import { runSearch } from "../../shared/talebound-solver/run-search.js";
import type { Tetromino } from "../../shared/talebound-solver/tetromino-solver.js";

type DatasetEvent<T> = { currentTarget: { dataset: T } };
type Touch = { identifier: number; clientX: number; clientY: number };
type PaintEvent = DatasetEvent<{ id: number }> & { changedTouches: Touch[] };
interface Painting {
    finger: number;
    stroke: BoardStroke;
    points: Touch[];
    rect?: BoardRect;
    ended: boolean;
    measuring: boolean;
}
type Navigation = "edit-board" | "choose-pieces" | "solve";
interface SolverPage {
    data: State & {
        boards: typeof boards;
        maxSize: number;
        painted: Record<number, boolean>;
        paintBlocked: boolean;
    };
    dispatch(action: Action): void;
    onUnload(): void;
    selectBoard(event: DatasetEvent<{ index: number }>): void;
    resize(
        event: DatasetEvent<{ axis: "width" | "height"; delta: string }>,
    ): void;
    startPaint(event: PaintEvent): void;
    movePaint(event: PaintEvent): void;
    endPaint(event: PaintEvent): void;
    cancelPaint(event: PaintEvent): void;
    previewPaint(stroke: BoardStroke): void;
    finishPaint(stroke: BoardStroke): void;
    changeCount(event: DatasetEvent<{ shape: Tetromino; delta: string }>): void;
    navigate(event: DatasetEvent<{ action: Navigation }>): void;
}
declare function Page(
    page: SolverPage &
        ThisType<
            SolverPage & {
                setData(data: Partial<SolverPage["data"]>): void;
                painting?: Painting;
                cancelSearch?: () => void;
            }
        >,
): void;
declare const wx: {
    createSelectorQuery(): {
        select(selector: string): {
            boundingClientRect(callback: (rect: BoardRect | null) => void): {
                exec(): void;
            };
        };
    };
    pageScrollTo(options: { scrollTop: number; duration: number }): void;
};

Page({
    data: {
        boards,
        maxSize,
        ...initialState(),
        painted: {},
        paintBlocked: false,
    },
    dispatch(action) {
        const next = update(this.data, action);
        if (next === this.data) return;
        const stepChanged = next.step !== this.data.step;
        if (this.data.isSearching && !next.isSearching) {
            this.cancelSearch?.();
            this.cancelSearch = undefined;
        }
        this.painting = undefined;
        this.setData({ ...next, painted: {} });
        if (action.type === "solve") {
            this.cancelSearch = runSearch(
                { ...next.board, counts: next.counts },
                (outcome) =>
                    this.dispatch({ type: "search-completed", outcome }),
            );
        }
        if (stepChanged) wx.pageScrollTo({ scrollTop: 0, duration: 0 });
    },
    onUnload() {
        this.cancelSearch?.();
        this.painting = undefined;
    },
    selectBoard(event) {
        this.dispatch({
            type: "select-board",
            index: Number(event.currentTarget.dataset.index),
        });
    },
    resize(event) {
        const { axis, delta } = event.currentTarget.dataset;
        this.dispatch({ type: "resize", axis, delta: Number(delta) });
    },
    startPaint(event) {
        if (this.painting || this.data.step !== "board") return;
        const id = Number(event.currentTarget.dataset.id);
        const cell = this.data.cells[id];
        const finger = event.changedTouches[0];
        if (!cell || !finger) return;

        const { width, height } = this.data.board;
        const stroke = new BoardStroke(width, height, id, !cell.hole);
        const active: Painting = {
            finger: finger.identifier,
            stroke,
            points: [],
            ended: false,
            measuring: true,
        };
        this.painting = active;
        this.previewPaint(stroke);
        wx.createSelectorQuery()
            .select("#editor-grid")
            .boundingClientRect((rect) => {
                if (this.painting !== active) return;
                active.measuring = false;
                if (!rect) {
                    active.points = [];
                    if (active.ended) this.finishPaint(stroke);
                    return;
                }
                active.rect = rect;
                stroke.startAt(finger.clientX, finger.clientY, rect);
                for (const point of active.points)
                    stroke.move(point.clientX, point.clientY, rect);
                active.points = [];
                if (active.ended) this.finishPaint(stroke);
                else this.previewPaint(stroke);
            })
            .exec();
    },
    movePaint(event) {
        const active = this.painting;
        const point = event.changedTouches.find(
            ({ identifier }) => identifier === active?.finger,
        );
        if (!active || !point || active.ended) return;
        if (active.measuring) {
            active.points.push(point);
        } else if (
            active.rect &&
            active.stroke.move(point.clientX, point.clientY, active.rect).length
        ) {
            this.previewPaint(active.stroke);
        }
    },
    endPaint(event) {
        const active = this.painting;
        const point = event.changedTouches.find(
            ({ identifier }) => identifier === active?.finger,
        );
        if (!active || !point) return;
        if (active.measuring) {
            active.ended = true;
            active.points.push(point);
            return;
        }
        if (active.rect)
            active.stroke.move(point.clientX, point.clientY, active.rect);
        this.finishPaint(active.stroke);
    },
    cancelPaint(event) {
        const active = this.painting;
        if (
            !active ||
            !event.changedTouches.some(
                ({ identifier }) => identifier === active.finger,
            )
        )
            return;
        this.painting = undefined;
        this.setData({ painted: {} });
    },
    previewPaint(stroke) {
        this.setData({
            painted: Object.fromEntries(
                Array.from(stroke.ids, (id) => [id, true]),
            ),
            paintBlocked: stroke.blocked,
        });
    },
    finishPaint(stroke) {
        this.painting = undefined;
        this.dispatch({
            type: "paint-cells",
            ids: [...stroke.ids],
            blocked: stroke.blocked,
        });
    },
    changeCount(event) {
        const { shape, delta } = event.currentTarget.dataset;
        this.dispatch({ type: "change-count", shape, delta: Number(delta) });
    },
    navigate(event) {
        this.dispatch({ type: event.currentTarget.dataset.action });
    },
});
