import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const target = process.argv[2];
const targets = {
    web: {
        directory: "apps/talebound-solver",
        module: "ES2022",
        syntax: "ES2020",
        sources: ["main.ts"],
        assets: ["index.html", "style.css"],
    },
    wechat: {
        directory: "miniprograms/talebound-solver",
        module: "CommonJS",
        syntax: "ES2019",
        sources: ["app.ts", "pages/index/index.ts"],
        assets: [
            "app.json",
            "pages/index/index.wxml",
            "pages/index/index.wxss",
        ],
    },
};
if (target && !Object.hasOwn(targets, target))
    throw new Error("Expected web or wechat");

for (const platform of target ? [target] : Object.keys(targets)) {
    const { directory, module, syntax, sources, assets } = targets[platform];
    const app = path.join(root, directory);
    const out = path.join(app, "dist");
    const stage = mkdtempSync(path.join(os.tmpdir(), "pretzel-talebound-"));
    try {
        // Stage platform entry points and shared packages in their runtime layout.
        for (const entry of sources) {
            const destination = path.join(stage, entry);
            mkdirSync(path.dirname(destination), { recursive: true });
            cpSync(path.join(app, entry), destination);
        }
        for (const name of [
            "talebound-solver/board-stroke.ts",
            "talebound-solver/model.ts",
            "talebound-solver/run-search.ts",
            "talebound-solver/tetromino-solver.ts",
        ]) {
            const destination = path.join(stage, "shared", name);
            mkdirSync(path.dirname(destination), { recursive: true });
            cpSync(path.join(root, "packages", name), destination);
        }
        execFileSync(
            process.execPath,
            [
                "node_modules/typescript/bin/tsc",
                "--target",
                syntax,
                "--module",
                module,
                "--strict",
                "--rewriteRelativeImportExtensions",
                "--noEmitOnError",
                "--rootDir",
                stage,
                "--outDir",
                out,
                ...sources.map((entry) => path.join(stage, entry)),
            ],
            { cwd: root, stdio: "inherit" },
        );
        for (const entry of assets) {
            const destination = path.join(out, entry);
            mkdirSync(path.dirname(destination), { recursive: true });
            cpSync(path.join(app, entry), destination);
        }
    } finally {
        rmSync(stage, { recursive: true, force: true });
    }
}
