import assert from "node:assert/strict";
import { test } from "node:test";
import { formatSelfRank } from "../assets/scripts/game/rank-self.ts";
import { buildSelfRow } from "../assets/scripts/ui/rank-board.ts";

test("invalid self ranks fall back to a dash", () => {
    assert.equal(formatSelfRank(null), "—");
    assert.equal(formatSelfRank(0), "—");
    assert.equal(formatSelfRank(-2), "—");
    assert.equal(formatSelfRank(1.5), "—");
    assert.equal(formatSelfRank(7), "7");
});

test("the self row shows the rank or a dash instead of zero", () => {
    assert.equal(buildSelfRow(120, null).rankText, "—");
    assert.equal(buildSelfRow(120, null).rank, 0);
    assert.equal(buildSelfRow(120, 4).rankText, "4");
    assert.equal(buildSelfRow(120, 4).rank, 4);
});
