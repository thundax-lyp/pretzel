import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const directory = process.argv[2];
const config = JSON.parse(
    fs.readFileSync(path.join(directory, "project.config.json"), "utf8"),
);
const game = JSON.parse(
    fs.readFileSync(path.join(directory, "game.json"), "utf8"),
);
assert.equal(
    config.appid,
    process.env.MAHJONG_MATCH_WECHAT_GAME_APP_ID,
    "AppID mismatch",
);
assert.equal(config.compileType, "game");
assert.equal(game.deviceOrientation, "portrait");
for (const file of ["game.js", "game.json", "project.config.json"])
    assert.ok(fs.statSync(path.join(directory, file)).size > 0, file);
const entries = fs.readdirSync(directory, { recursive: true });
const data = entries.filter(
    (file) => file.startsWith("data-package/") && /\.data\./u.test(file),
);
assert.ok(data.length > 0, "Missing local data subpackage");
const bytes = data.reduce(
    (sum, file) => sum + fs.statSync(path.join(directory, file)).size,
    0,
);
console.log(
    "Verified: expected AppID, portrait, compileType=game, local data subpackage",
    bytes,
    "bytes",
);
