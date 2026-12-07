import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const project = fileURLToPath(new URL("../", import.meta.url));
const editor =
    process.env.TUANJIE_EDITOR_PATH ??
    "/Volumes/storage/Applications/Tuanjie/Tuanjie.app/Contents/MacOS/Tuanjie";
const appid = process.env.MAHJONG_MATCH_WECHAT_GAME_APP_ID?.trim();
if (!/^wx[0-9a-f]{16}$/.test(appid ?? "")) {
    throw new Error(
        "Set MAHJONG_MATCH_WECHAT_GAME_APP_ID in the repository .env",
    );
}

const output = path.join(project, "build", "wechat");
fs.mkdirSync(output, { recursive: true });
const sdkConfig = path.join(
    project,
    "Assets/WX-WASM-SDK-V3/Editor/MiniGameConfig.asset",
);
const configTemplate = path.join(project, "wechat/sdk-config.asset");
const projectSettings = path.join(
    project,
    "ProjectSettings/ProjectSettings.asset",
);
fs.copyFileSync(configTemplate, sdkConfig);
const log = path.join(output, "export.log");
const result = spawnSync(
    editor,
    [
        "-batchmode",
        "-quit",
        "-projectPath",
        project,
        "-buildTarget",
        "MiniGame",
        "-minigamesubplatform",
        "weixin",
        "-executeMethod",
        "MahjongWeChatExport.Run",
        "-logFile",
        log,
    ],
    {
        env: { ...process.env, MAHJONG_WECHAT_OUTPUT: output },
        stdio: ["ignore", "ignore", "ignore"],
    },
);
fs.copyFileSync(configTemplate, sdkConfig);
const settings = fs.readFileSync(projectSettings, "utf8");
const portable = settings.replace(
    /^(  weixinMiniGameTemplate: )(?:PROJECT|PATH):[^\r\n]+/m,
    "$1APPLICATION:Default",
);
if (portable !== settings) fs.writeFileSync(projectSettings, portable);
if (result.error) throw result.error;
if (result.status !== 0) {
    throw new Error("Tuanjie export failed. See the local log at " + log);
}

const exportDir = path.join(output, "minigame");
for (const name of ["project.config.json", "game.json"]) {
    const configFile = path.join(exportDir, name);
    const generated = JSON.parse(fs.readFileSync(configFile, "utf8"));
    const shared = JSON.parse(
        fs.readFileSync(path.join(project, "wechat", name), "utf8"),
    );
    const config = { ...generated, ...shared };
    if (shared.setting)
        config.setting = { ...generated.setting, ...shared.setting };
    fs.writeFileSync(configFile, JSON.stringify(config, null, 4) + "\n");
}

const verifier = spawnSync(
    process.execPath,
    [path.join(project, "tools/verify-wechat-output.mjs"), exportDir],
    { stdio: "inherit" },
);
if (verifier.error) throw verifier.error;
if (verifier.status !== 0) process.exitCode = 1;
