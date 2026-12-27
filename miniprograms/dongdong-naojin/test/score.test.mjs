import assert from "node:assert/strict";
import { test } from "node:test";
import { ScoreManager } from "../assets/scripts/game/score-manager.ts";
import { GAME_TIME_RULES } from "../assets/scripts/data/game-config.ts";
import { BaseGame } from "../assets/scripts/mini-games/base-game.ts";

function input(overrides = {}) {
    return {
        success: true,
        correctCount: 10,
        totalCount: 10,
        errorCount: 0,
        toleranceLimit: 5,
        timeRule: "timed",
        remainingTimeRatio: 1,
        averageReactionMs: 0,
        difficulty: 1,
        ...overrides,
    };
}

test("failed round scores zero and never goes negative", () => {
    assert.equal(ScoreManager.compute(input({ success: false })), 0);
    assert.equal(
        ScoreManager.compute(
            input({ success: false, correctCount: 0, errorCount: 99 }),
        ),
        0,
    );
});

test("perfect round at level 1 scores 100", () => {
    assert.equal(ScoreManager.compute(input()), 100);
});

test("perfect round at level 5 scores 150", () => {
    assert.equal(ScoreManager.compute(input({ difficulty: 5 })), 150);
});

test("accuracy ratio scales the 30-point slice", () => {
    const value = ScoreManager.compute(
        input({ correctCount: 5, totalCount: 10 }),
    );
    assert.equal(value, Math.round((40 + 15 + 20 + 10) * 1.0));
});

test("timed rule uses remaining time ratio", () => {
    const value = ScoreManager.compute(input({ remainingTimeRatio: 0.5 }));
    assert.equal(value, Math.round((40 + 30 + 10 + 10) * 1.0));
});

test("reaction rule uses difficulty baseline", () => {
    const value = ScoreManager.compute(
        input({ timeRule: "reaction", averageReactionMs: 600, difficulty: 1 }),
    );
    assert.equal(value, Math.round((40 + 30 + 10 + 10) * 1.0));
});

test("precision rule grants full time on error-free completion", () => {
    const value = ScoreManager.compute(
        input({ timeRule: "precision", remainingTimeRatio: 0.3 }),
    );
    assert.equal(value, 100);
});

test("precision rule falls back to remaining time with errors", () => {
    const value = ScoreManager.compute(
        input({
            timeRule: "precision",
            remainingTimeRatio: 0.5,
            errorCount: 1,
        }),
    );
    assert.equal(value, Math.round((40 + 30 + 10 + 8) * 1.0));
});

test("stability ratio caps at tolerance limit", () => {
    assert.equal(ScoreManager.stabilityRatio(3, 5), 0.4);
    assert.equal(ScoreManager.stabilityRatio(5, 5), 0);
    assert.equal(ScoreManager.stabilityRatio(9, 5), 0);
});

test("all playable games have a time rule", () => {
    const ids = [
        "G01",
        "G02",
        "G03",
        "G04",
        "G05",
        "G06",
        "G07",
        "G08",
        "G09",
        "G10",
        "G11",
        "G12",
        "G13",
        "G14",
        "G15",
        "G16",
    ];
    assert.equal(Object.keys(GAME_TIME_RULES).length, ids.length);
    for (const id of ids) {
        assert.ok(
            ["timed", "reaction", "precision"].includes(GAME_TIME_RULES[id]),
            `missing time rule for ${id}`,
        );
    }
});

test("base game finishes with a scored result", () => {
    class FakeGame extends BaseGame {
        buildScoreInput() {
            return { ...input(), difficulty: this.config.difficulty };
        }
    }
    const game = new FakeGame({ gameId: "G01", difficulty: 1 });
    game.start();
    const result = game.finish();
    assert.equal(result.gameId, "G01");
    assert.equal(result.success, true);
    assert.equal(result.score, 100);
    assert.ok(result.duration >= 0);
});
