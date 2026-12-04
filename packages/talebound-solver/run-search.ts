import {
    searchSteps,
    type Puzzle,
    type SolveResult,
} from "./tetromino-solver.ts";

export type SearchOutcome = SolveResult | { status: "timeout" | "error" };

const sliceMs = 8;
const timeoutMs = 10_000;

/** Run on Web and WeChat without monopolizing the UI event loop. */
export function runSearch(
    puzzle: Puzzle,
    complete: (outcome: SearchOutcome) => void,
): () => void {
    const steps = searchSteps(puzzle);
    const deadline = Date.now() + timeoutMs;
    let timer = setTimeout(tick, 0);

    function tick() {
        const sliceEnd = Date.now() + sliceMs;
        if (Date.now() >= deadline) {
            complete({ status: "timeout" });
            return;
        }

        let outcome: SearchOutcome | undefined;
        try {
            do {
                const next = steps.next();
                if (next.done) {
                    outcome = next.value;
                    break;
                }
            } while (Date.now() < sliceEnd);
        } catch {
            outcome = { status: "error" };
        }
        if (outcome) complete(outcome);
        else timer = setTimeout(tick, 0);
    }

    return () => clearTimeout(timer);
}
