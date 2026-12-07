import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { stripTypeScriptTypes } from "node:module";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const checkout = process.argv[2];
if (!checkout) throw new Error("Pass the path to the Pretzel checkout.");
const source = resolve(checkout, "miniprograms/mahjong-match/assets");
const resources = new URL("../Assets/Resources/", import.meta.url);
const round = await import(pathToFileURL(resolve(source, "scripts/round.ts")));
const screen = await readFile(
    resolve(source, "scripts/start-screen.ts"),
    "utf8",
);
const declaration = screen.match(
    /const TUTORIAL_BOARD: PlacedTile\[\] = [\s\S]*?\n\];/u,
);
if (!declaration) throw new Error("Could not locate the Cocos tutorial board.");
const tutorial = Function(
    "BOARD_COLUMN_STEP",
    "BOARD_ROW_STEP",
    stripTypeScriptTypes(declaration[0]) + "\nreturn TUTORIAL_BOARD;",
)(round.BOARD_COLUMN_STEP, round.BOARD_ROW_STEP);

let seed = 123456789;
const originalRandom = Math.random;
let fullBoard;
try {
    Math.random = () => {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    fullBoard = round.deal(0);
} finally {
    Math.random = originalRandom;
}

function replay(tiles, teaching = false) {
    const board = [...tiles];
    const tray = [];
    const matches = [];
    while (board.length) {
        const guidedSuit =
            teaching && board.some((tile) => tile.layer === 1)
                ? "万"
                : teaching && board.some((tile) => tile.suit === "筒")
                  ? "筒"
                  : null;
        const index =
            teaching && !guidedSuit
                ? 0
                : board.findLastIndex(
                      (tile) => !guidedSuit || tile.suit === guidedSuit,
                  );
        const [tile] = board.splice(index, 1);
        if (board.some((other) => round.covers(other, tile))) {
            throw new Error("Replay attempted to pick a covered tile.");
        }
        tray.push(tile);
        const match = round.findMatch(tray);
        if (match) {
            matches.push(match.match);
            for (const index of [...match.indices].reverse())
                tray.splice(index, 1);
        }
        if (tray.length >= round.SLOT_CAPACITY)
            throw new Error("Replay filled the tray.");
    }
    if (tray.length) throw new Error("Replay left unmatched tiles.");
    return matches;
}

const tutorialMatches = replay(tutorial, true);
const fullMatches = replay(fullBoard);
if (
    tutorial.length !== 12 ||
    tutorialMatches.join(",") !== "顺子,刻子,顺子,刻子" ||
    fullBoard.length !== 240 ||
    new Set(fullBoard.map((tile) => tile.layer)).size !== 9 ||
    fullMatches.filter((match) => match === "顺子").length !== 48 ||
    fullMatches.filter((match) => match === "刻子").length !== 32
) {
    throw new Error("Unexpected tutorial or full-board dimensions.");
}

for (const [name, tiles] of [
    ["tutorial", tutorial],
    ["full-board", fullBoard],
]) {
    const data = {
        tileWidth: round.TILE_WIDTH,
        tileHeight: round.TILE_HEIGHT,
        slotCapacity: round.SLOT_CAPACITY,
        tiles: tiles.map((tile, id) => ({
            id,
            ...tile,
            face: round.faceName(tile),
        })),
    };
    await writeFile(
        new URL(name + ".json", resources),
        JSON.stringify(data, null, 4) + "\n",
    );
}

const layouts = Array.from(
    { length: round.BOARD_LAYOUT_COUNT },
    (_, index) => ({
        tiles: round
            .deal(index)
            .map(({ x, y, layer }) => ({ x, y, layer }))
            .sort((a, b) => a.layer - b.layer || a.y - b.y || a.x - b.x),
    }),
);
await writeFile(
    new URL("challenge-layouts.json", resources),
    JSON.stringify({ layouts }) + "\n",
);

await mkdir(new URL("Faces/", resources), { recursive: true });
await Promise.all(
    round.FACE_FILES.map((face) =>
        copyFile(
            resolve(source, "table/tiles", face + ".png"),
            new URL("Faces/" + face + ".png", resources),
        ),
    ),
);
for (const clip of ["tile-select", "tile-match", "round-clear"]) {
    await copyFile(
        resolve(source, "audio", clip + ".mp3"),
        new URL(clip + ".mp3", resources),
    );
}

console.log(
    `Tutorial: ${tutorial.length} tiles, ${tutorialMatches.join(" / ")}`,
);
console.log(
    `Full board: ${fullBoard.length} tiles, ${new Set(fullBoard.map((tile) => tile.layer)).size} layers, ${fullMatches.length} matches`,
);

await mkdir(new URL("Result/", resources), { recursive: true });
for (const art of ["settings-panel", "settings-buttons", "result-lettering"]) {
    await copyFile(
        resolve(source, "settings", art + ".png"),
        new URL("Result/" + art + ".png", resources),
    );
}

await mkdir(new URL("Home/", resources), { recursive: true });
await copyFile(
    resolve(source, "home", "home-background.png"),
    new URL("Home/home-background.bytes", resources),
);
await promisify(execFile)("sips", [
    "-s",
    "format",
    "png",
    "-c",
    "354",
    "590",
    "--cropOffset",
    "885",
    "85",
    resolve(source, "home", "home-controls.png"),
    "--out",
    fileURLToPath(new URL("Home/home-controls.bytes", resources)),
]);
