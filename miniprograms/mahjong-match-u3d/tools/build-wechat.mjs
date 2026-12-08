import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const project = fileURLToPath(new URL("../", import.meta.url));
const editor = process.env.TUANJIE_EDITOR_PATH;
const ide = process.env.WECHAT_DEVTOOLS_CLI_PATH;
const stagingRoot = process.env.TUANJIE_BUILD_ROOT;
const openIde = process.argv.includes("--open");
const appid = process.env.MAHJONG_MATCH_WECHAT_GAME_APP_ID?.trim();
if (!/^wx[0-9a-f]{16}$/.test(appid ?? "")) {
    throw new Error(
        "Set MAHJONG_MATCH_WECHAT_GAME_APP_ID in the repository .env",
    );
}
const buildEnv = { ...process.env, MAHJONG_MATCH_WECHAT_GAME_APP_ID: appid };

function checkExecutable(executable, setting) {
    if (!executable || !path.isAbsolute(executable)) {
        throw new Error(
            "Set " + setting + " to an absolute path in the repository .env.",
        );
    }
    try {
        fs.accessSync(executable, fs.constants.X_OK);
    } catch {
        throw new Error(
            "Executable unavailable at " +
                executable +
                ". Set " +
                setting +
                " to its absolute path.",
        );
    }
}

function run(command, args, options, failure) {
    const result = spawnSync(command, args, options);
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(failure);
}

checkExecutable(editor, "TUANJIE_EDITOR_PATH");
if (openIde) checkExecutable(ide, "WECHAT_DEVTOOLS_CLI_PATH");

if (!stagingRoot || !path.isAbsolute(stagingRoot)) {
    throw new Error(
        "Set TUANJIE_BUILD_ROOT to an absolute path in the repository .env.",
    );
}

const output = path.join(project, "build", "wechat");
fs.mkdirSync(output, { recursive: true });
const exportDir = fs.mkdtempSync(path.join(output, ".minigame-"));

try {
    fs.mkdirSync(stagingRoot, { recursive: true });
    const staging = fs.mkdtempSync(path.join(stagingRoot, ".pretzel-mahjong-"));
    try {
        const probe = path.join(staging, "CaseProbe");
        fs.writeFileSync(probe, "");
        if (!fs.existsSync(path.join(staging, "caseprobe"))) {
            throw new Error(
                "Set TUANJIE_BUILD_ROOT to a writable directory on a case-insensitive volume.",
            );
        }
        fs.unlinkSync(probe);

        run(
            process.execPath,
            [path.join(project, "tools/install-wechat-sdk.mjs")],
            { stdio: "inherit" },
            "WeChat SDK setup failed.",
        );
        for (const directory of ["Assets", "Packages", "ProjectSettings"]) {
            fs.cpSync(
                path.join(project, directory),
                path.join(staging, directory),
                {
                    recursive: true,
                    filter: (source) =>
                        !path.basename(source).startsWith(".wechat-sdk-"),
                },
            );
        }
        fs.copyFileSync(
            path.join(project, "wechat/sdk-config.asset"),
            path.join(
                staging,
                "Assets/WX-WASM-SDK-V3/Editor/MiniGameConfig.asset",
            ),
        );

        const stagingOutput = path.join(staging, "build", "wechat");
        fs.mkdirSync(stagingOutput, { recursive: true });
        const log = path.join(output, "export.log");
        console.log("Exporting with Tuanjie. Local log: " + log);
        const stagingLog = path.join(stagingOutput, "export.log");
        try {
            run(
                editor,
                [
                    "-batchmode",
                    "-quit",
                    "-projectPath",
                    staging,
                    "-buildTarget",
                    "MiniGame",
                    "-minigamesubplatform",
                    "weixin",
                    "-executeMethod",
                    "MahjongWeChatExport.Run",
                    "-logFile",
                    stagingLog,
                ],
                {
                    env: { ...buildEnv, MAHJONG_WECHAT_OUTPUT: stagingOutput },
                    stdio: "ignore",
                },
                "Tuanjie export failed. See the local log at " + log,
            );
        } finally {
            if (fs.existsSync(stagingLog)) {
                const pendingLog = path.join(exportDir, "export.log");
                fs.copyFileSync(stagingLog, pendingLog);
                fs.renameSync(pendingLog, log);
            }
        }
        fs.cpSync(path.join(stagingOutput, "minigame"), exportDir, {
            recursive: true,
        });
    } finally {
        fs.rmSync(staging, { recursive: true, force: true });
    }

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

    run(
        process.execPath,
        [path.join(project, "tools/verify-wechat-output.mjs"), exportDir],
        { env: buildEnv, stdio: "inherit" },
        "WeChat output verification failed.",
    );

    const minigame = path.join(output, "minigame");
    const privateConfig = path.join(minigame, "project.private.config.json");
    if (fs.existsSync(privateConfig)) {
        fs.copyFileSync(
            privateConfig,
            path.join(exportDir, path.basename(privateConfig)),
        );
    }

    const previous = fs.mkdtempSync(path.join(output, ".previous-"));
    const backup = path.join(previous, "minigame");
    if (fs.existsSync(minigame)) fs.renameSync(minigame, backup);
    try {
        fs.renameSync(exportDir, minigame);
    } catch (error) {
        if (fs.existsSync(backup)) fs.renameSync(backup, minigame);
        throw error;
    } finally {
        if (!fs.existsSync(backup) || fs.existsSync(minigame)) {
            fs.rmSync(previous, { recursive: true, force: true });
        }
    }

    if (openIde) {
        run(
            ide,
            ["open", "--project", minigame],
            { stdio: "inherit" },
            "Could not open WeChat DevTools. Check the IDE service port in Settings → Security.",
        );
    }
} finally {
    fs.rmSync(exportDir, { recursive: true, force: true });
}
