import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { initialState, update } from "../packages/talebound-solver/model.ts";
import { runSearch } from "../packages/talebound-solver/run-search.ts";

function fiveByFourBoard() {
    let state = initialState();
    for (let i = 0; i < 3; i++) {
        state = update(state, { type: "resize", axis: "width", delta: -1 });
    }
    for (const id of [5, 6, 7, 19]) {
        state = update(state, {
            type: "paint-cells",
            ids: [id],
            blocked: true,
        });
    }
    return state;
}

test("solves the edited 5×4 board and preserves holes and counts on return", async () => {
    let state = fiveByFourBoard();
    state = update(state, { type: "choose-pieces" });
    assert.equal(update(state, { type: "solve" }), state);
    for (const shape of ["I", "O", "O", "T"]) {
        state = update(state, { type: "change-count", shape, delta: 1 });
    }
    state = update(state, { type: "solve" });
    assert.equal(state.isSearching, true);
    assert.equal(state.resultTitle, "正在求解…");
    const { board, counts } = state;
    const outcome = await new Promise((resolve) => {
        runSearch({ ...board, counts }, resolve);
    });
    state = update(state, { type: "search-completed", outcome });
    assert.equal(state.isSearching, false);
    assert.equal(state.hasSolution, true);
    assert.deepEqual(
        state.cells.filter(({ hole }) => hole).map(({ id }) => id),
        [5, 6, 7, 19],
    );
    assert.equal(state.cells.filter(({ color }) => color).length, 16);
    assert.equal(state.cells[11].color, state.cells[12].color);
    assert.match(state.cells[11].edges, /edge-right/);
    assert.match(state.cells[12].edges, /edge-left/);

    state = update(state, { type: "choose-pieces" });
    state = update(state, { type: "edit-board" });
    assert.deepEqual(state.board, board);
    assert.deepEqual(state.counts, counts);
});

test("reports exhausted search and timeout separately and can cancel pending work", async () => {
    let state = update(fiveByFourBoard(), { type: "choose-pieces" });
    for (const shape of ["I", "I", "O", "O"]) {
        state = update(state, { type: "change-count", shape, delta: 1 });
    }
    state = update(state, { type: "solve" });
    const puzzle = { ...state.board, counts: state.counts };
    const timedOut = update(state, {
        type: "search-completed",
        outcome: { status: "timeout" },
    });
    assert.equal(timedOut.resultTitle, "求解超时");

    const outcome = await new Promise((resolve) => {
        runSearch(puzzle, resolve);
    });
    assert.deepEqual(outcome, { status: "unsolvable" });
    assert.match(
        update(state, { type: "search-completed", outcome }).resultTitle,
        /无解/,
    );

    let completed = false;
    const cancel = runSearch(puzzle, () => {
        completed = true;
    });
    cancel();
    await wait(0);
    assert.equal(completed, false);
    const back = update(state, { type: "choose-pieces" });
    assert.equal(back.isSearching, false);
    assert.equal(update(back, { type: "search-completed", outcome }), back);
});

test("tells users to add space when fewer than four cells remain", () => {
    let state = update(initialState(), {
        type: "resize",
        axis: "width",
        delta: -7,
    });
    state = update(state, { type: "resize", axis: "height", delta: -1 });
    for (let open = 3; open >= 0; open--) {
        assert.match(state.areaHint, /恢复格子或扩大棋盘/);
        assert.equal(update(state, { type: "choose-pieces" }), state);
        if (open)
            state = update(state, {
                type: "paint-cells",
                ids: [open - 1],
                blocked: true,
            });
    }
});

test("applies a batch of painted cells without duplicating existing holes", () => {
    let state = update(initialState(), {
        type: "paint-cells",
        ids: [0, 1, 2, 3, 4, 5, 24, 24],
        blocked: true,
    });
    assert.equal(state.board.holes.length, 7);
    state = update(state, {
        type: "paint-cells",
        ids: [0, 1, 2, 3, 4, 5],
        blocked: false,
    });
    assert.deepEqual(state.board.holes, [[3, 0]]);
});
