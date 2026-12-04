import {
    boards,
    initialState,
    maxSize,
    update,
    type Action,
} from "./shared/talebound-solver/model.js";
import { runSearch } from "./shared/talebound-solver/run-search.js";

function byId<T extends HTMLElement = HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing element: ${id}`);
    return element as T;
}

function button(label: string, click: () => void): HTMLButtonElement {
    const control = document.createElement("button");
    control.type = "button";
    control.textContent = label;
    control.addEventListener("click", click);
    return control;
}

let state = initialState();
let cancelSearch: (() => void) | undefined;
const editor = byId("editor");
const grid = byId("grid");
const inventory = byId("inventory");
const heading = byId("step-heading");
const resultHeading = byId("result-heading");
const resultDetails = byId("result-details");
const edit = byId<HTMLButtonElement>("edit-board");
const adjust = byId<HTMLButtonElement>("adjust-pieces");
const choose = byId<HTMLButtonElement>("choose-pieces");
const solve = byId<HTMLButtonElement>("solve");

boards.forEach(({ name }, index) => {
    byId("boards").append(
        button(name, () => dispatch({ type: "select-board", index })),
    );
});

const dimensions = (["width", "height"] as const).map((axis) => {
    const name = axis === "width" ? "宽" : "高";
    const group = document.createElement("div");
    const output = document.createElement("span");
    const controls = [-1, 1].map((delta) => {
        const control = button(delta < 0 ? "−" : "+", () =>
            dispatch({ type: "resize", axis, delta }),
        );
        control.setAttribute(
            "aria-label",
            `${delta < 0 ? "减小" : "增加"}棋盘${name}`,
        );
        return control;
    });
    group.append(controls[0], output, controls[1]);
    byId("dimensions").append(group);
    return { axis, name, output, controls };
});

const counts = state.inventory.map(({ shape, pixels, color }) => {
    const row = document.createElement("div");
    row.className = "piece";
    const icon = pixels
        .map(
            (line) =>
                `<span>${line.map((filled) => `<i class="${filled ? "filled" : ""}"></i>`).join("")}</span>`,
        )
        .join("");
    row.innerHTML = `<div class="icon" style="--piece:${color}" aria-hidden="true">${icon}</div>`;
    const output = document.createElement("output");
    const decrease = button("−", () =>
        dispatch({ type: "change-count", shape, delta: -1 }),
    );
    const increase = button("+", () =>
        dispatch({ type: "change-count", shape, delta: 1 }),
    );
    decrease.setAttribute("aria-label", `减少 ${shape}`);
    increase.setAttribute("aria-label", `增加 ${shape}`);
    row.append(decrease, output, increase);
    inventory.append(row);
    return { decrease, output, increase };
});

function dispatch(action: Action) {
    const next = update(state, action);
    if (next === state) return;
    const stepChanged = next.step !== state.step;
    if (state.isSearching && !next.isSearching) {
        cancelSearch?.();
        cancelSearch = undefined;
    }
    state = next;
    render();
    if (action.type === "solve") {
        cancelSearch = runSearch(
            { ...next.board, counts: next.counts },
            (outcome) => dispatch({ type: "search-completed", outcome }),
        );
    }
    if (stepChanged || action.type === "search-completed") {
        (state.step === "result" && !state.hasSolution
            ? resultHeading
            : heading
        ).focus({
            preventScroll: true,
        });
        window.scrollTo(0, 0);
    }
    if (action.type === "toggle-cell")
        grid.querySelectorAll("button")[action.id]?.focus();
}

function render() {
    const {
        step,
        board,
        cells,
        areaHint,
        countHint,
        hasSolution,
        resultTitle,
        resultHint,
    } = state;
    heading.textContent =
        step === "board" ? "编辑棋盘" : step === "pieces" ? "选棋子" : "看结果";
    byId("app-header").hidden = step === "result";
    byId("workbench").classList.toggle("result-panel", step === "result");
    resultHeading.hidden = step !== "result" || hasSolution;
    resultHeading.textContent = resultTitle;
    resultDetails.hidden = !hasSolution;
    resultDetails.textContent = hasSolution
        ? `${board.width} × ${board.height} · ${state.selected} 块`
        : "";
    editor.hidden = step !== "board";
    inventory.hidden = step !== "pieces";
    edit.hidden = step !== "pieces";
    adjust.hidden = step !== "result";
    choose.hidden = step !== "board";
    choose.disabled = !state.validArea;
    solve.hidden = step !== "pieces";
    solve.disabled = !state.ready;
    const feedback = byId("feedback");
    feedback.hidden = step === "result" && !resultHint;
    feedback.textContent =
        step === "board"
            ? areaHint
            : step === "pieces"
              ? countHint
              : resultHint;
    dimensions.forEach(({ axis, name, output, controls }) => {
        output.textContent = `${name} ${board[axis]}`;
        controls[0].disabled = board[axis] === 1;
        controls[1].disabled = board[axis] === maxSize;
    });
    counts.forEach(({ decrease, increase, output }, i) => {
        const item = state.inventory[i];
        decrease.disabled = !item.canDecrease;
        increase.disabled = !item.canIncrease;
        output.textContent = String(item.count);
    });
    grid.classList.toggle("preview", step === "pieces");
    grid.classList.toggle("solution", hasSolution);
    grid.classList.toggle("result-board", step === "result");
    grid.style.maxWidth =
        step === "result"
            ? `${Math.min(100, (100 * board.width) / board.height)}%`
            : "";
    grid.style.setProperty("--columns", String(board.width));
    grid.replaceChildren(
        ...cells.map(({ id, hole, edges, color }) => {
            const cell =
                step === "board"
                    ? button(hole ? "×" : "", () =>
                          dispatch({ type: "toggle-cell", id }),
                      )
                    : document.createElement("div");
            cell.className = `cell${hole ? (step === "board" ? " blocked" : " hole") : ""}`;
            if (step === "board") {
                cell.setAttribute(
                    "aria-label",
                    `第 ${Math.floor(id / board.width) + 1} 行第 ${(id % board.width) + 1} 列`,
                );
                cell.setAttribute("aria-pressed", String(hole));
            } else if (color) {
                cell.classList.add(...edges.split(" ").filter(Boolean));
                cell.style.backgroundColor = color;
            }
            return cell;
        }),
    );
}

edit.addEventListener("click", () => dispatch({ type: "edit-board" }));
adjust.addEventListener("click", () => dispatch({ type: "choose-pieces" }));
choose.addEventListener("click", () => dispatch({ type: "choose-pieces" }));
solve.addEventListener("click", () => dispatch({ type: "solve" }));
render();
