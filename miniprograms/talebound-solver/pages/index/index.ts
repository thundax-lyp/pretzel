import {
    boards,
    initialState,
    maxSize,
    update,
    type Action,
    type State,
} from "../../shared/talebound-solver/model.js";
import { runSearch } from "../../shared/talebound-solver/run-search.js";
import type { Tetromino } from "../../shared/talebound-solver/tetromino-solver.js";

type DatasetEvent<T> = { currentTarget: { dataset: T } };
type Navigation = "edit-board" | "choose-pieces" | "solve";
interface SolverPage {
    data: State & { boards: typeof boards; maxSize: number };
    dispatch(action: Action): void;
    onUnload(): void;
    selectBoard(event: DatasetEvent<{ index: number }>): void;
    resize(
        event: DatasetEvent<{ axis: "width" | "height"; delta: string }>,
    ): void;
    toggleCell(event: DatasetEvent<{ id: number }>): void;
    changeCount(event: DatasetEvent<{ shape: Tetromino; delta: string }>): void;
    navigate(event: DatasetEvent<{ action: Navigation }>): void;
}
declare function Page(
    page: SolverPage &
        ThisType<
            SolverPage & {
                setData(data: State): void;
                cancelSearch?: () => void;
            }
        >,
): void;
declare const wx: {
    pageScrollTo(options: { scrollTop: number; duration: number }): void;
};

Page({
    data: { boards, maxSize, ...initialState() },
    dispatch(action) {
        const next = update(this.data, action);
        if (next === this.data) return;
        const stepChanged = next.step !== this.data.step;
        if (this.data.isSearching && !next.isSearching) {
            this.cancelSearch?.();
            this.cancelSearch = undefined;
        }
        this.setData(next);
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
    toggleCell(event) {
        this.dispatch({
            type: "toggle-cell",
            id: Number(event.currentTarget.dataset.id),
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
