import assert from "node:assert/strict";
import { test } from "node:test";
import {
    formatSelfRank,
    parseSelfRank,
} from "../assets/scripts/game/rank-self.ts";
import { buildSelfRow } from "../assets/scripts/ui/rank-board.ts";

test("the published self rank is read back for the same week", () => {
    const value = JSON.stringify({
        mode: "week",
        rank: 3,
        week: "2026-12-07",
    });
    assert.equal(parseSelfRank(value, "week", "2026-12-07"), 3);
    assert.equal(parseSelfRank(value, "week", "2026-12-14"), null);
    assert.equal(parseSelfRank(value, "history", "2026-12-07"), null);
});

test("history ranks ignore the week but still validate the record", () => {
    const value = JSON.stringify({
        mode: "history",
        rank: 12,
        week: "2026-11-30",
    });
    assert.equal(parseSelfRank(value, "history", "2026-12-07"), 12);
});

test("invalid self ranks fall back to a dash", () => {
    assert.equal(formatSelfRank(null), "—");
    assert.equal(formatSelfRank(0), "—");
    assert.equal(formatSelfRank(-2), "—");
    assert.equal(formatSelfRank(1.5), "—");
    assert.equal(formatSelfRank(7), "7");
    assert.equal(parseSelfRank("not json", "week", ""), null);
    assert.equal(parseSelfRank(null, "week", ""), null);
    assert.equal(parseSelfRank(undefined, "week", ""), null);
    assert.equal(
        parseSelfRank(
            JSON.stringify({ mode: "week", rank: 0, week: "" }),
            "week",
            "",
        ),
        null,
    );
    assert.equal(
        parseSelfRank(
            JSON.stringify({ mode: "week", rank: 10000, week: "" }),
            "week",
            "",
        ),
        null,
    );
    assert.equal(
        parseSelfRank(
            JSON.stringify({ mode: "week", rank: "3", week: "" }),
            "week",
            "",
        ),
        null,
    );
});

test("the self row shows the rank or a dash instead of zero", () => {
    assert.equal(buildSelfRow(120, null).rankText, "—");
    assert.equal(buildSelfRow(120, null).rank, 0);
    assert.equal(buildSelfRow(120, 4).rankText, "4");
    assert.equal(buildSelfRow(120, 4).rank, 4);
});
