import fs from "node:fs";
import path from "node:path";
import { createPrivateKey } from "node:crypto";
import { fileURLToPath } from "node:url";
import { format, parseArgs } from "node:util";

// The official uploader logs request URLs containing the full AppID.
for (const method of ["log", "info", "warn", "error", "debug"]) {
    const original = console[method].bind(console);
    console[method] = (...args) =>
        original(
            format(...args).replace(
                /wx[0-9a-f]{16}/g,
                (id) => `wx…${id.slice(-4)}`,
            ),
        );
}

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const { values } = parseArgs({
    options: {
        version: { type: "string" },
        desc: { type: "string" },
        receipt: { type: "string" },
        check: { type: "boolean", default: false },
    },
});

function save(receipt, data) {
    fs.writeFileSync(receipt, JSON.stringify(data, null, 4) + "\n", {
        mode: 0o600,
    });
}

async function main() {
    const projectPath = path.join(root, "miniprograms/talebound-solver");
    const config = JSON.parse(
        fs.readFileSync(path.join(projectPath, "project.config.json"), "utf8"),
    );
    const privateConfigPath = path.join(
        projectPath,
        "project.private.config.json",
    );
    const privateConfig = fs.existsSync(privateConfigPath)
        ? JSON.parse(fs.readFileSync(privateConfigPath, "utf8"))
        : {};
    const { appid } = privateConfig;
    if (
        !/^wx[0-9a-f]{16}$/.test(appid ?? "") ||
        config.compileType !== "miniprogram" ||
        config.miniprogramRoot !== "dist/"
    ) {
        throw new Error(
            "Expected a formal AppID in project.private.config.json and native miniprogram with dist/ as its root",
        );
    }

    const dist = path.join(projectPath, "dist");
    const manifest = JSON.parse(
        fs.readFileSync(path.join(dist, "app.json"), "utf8"),
    );
    if (!manifest.pages?.includes("pages/index/index")) {
        throw new Error(
            "Build the Talebound Solver WeChat entry before uploading",
        );
    }
    for (const file of [
        "app.js",
        "pages/index/index.js",
        "pages/index/index.wxml",
        "pages/index/index.wxss",
        "shared/talebound-solver/board-stroke.js",
        "shared/talebound-solver/model.js",
        "shared/talebound-solver/run-search.js",
        "shared/talebound-solver/tetromino-solver.js",
    ]) {
        fs.accessSync(path.join(dist, file), fs.constants.R_OK);
    }

    const keyPath = path.join(root, "keys/talebound-solver-wechat-upload.key");
    createPrivateKey(fs.readFileSync(keyPath));
    const { default: ci } = await import("miniprogram-ci");
    const project = new ci.Project({
        appid,
        type: "miniProgram",
        projectPath,
        privateKeyPath: keyPath,
        ignores: ["node_modules/**/*"],
    });
    if (
        project.appid !== appid ||
        path.resolve(projectPath, project.miniprogramRoot) !== dist
    ) {
        throw new Error(
            "The uploader did not resolve the expected AppID and dist/ package root",
        );
    }
    if (values.check) {
        console.log(
            `Upload preflight passed for wx…${appid.slice(-4)}; no upload performed`,
        );
        return;
    }
    if (
        !/^\d+\.\d+\.\d+$/.test(values.version ?? "") ||
        !values.desc ||
        !path.isAbsolute(values.receipt ?? "")
    ) {
        throw new Error(
            "Use --version X.Y.Z --desc <description> --receipt <absolute path>",
        );
    }
    const receiptDir = fs.realpathSync(path.dirname(values.receipt));
    const relativeDir = path.relative(fs.realpathSync(root), receiptDir);
    if (relativeDir !== ".." && !relativeDir.startsWith(`..${path.sep}`)) {
        throw new Error("Use a receipt path outside the repository");
    }
    const receipt = path.join(receiptDir, path.basename(values.receipt));
    const state = {
        version: values.version,
        robot: 1,
        startedAt: new Date().toISOString(),
    };
    // An existing receipt must be reconciled before starting another upload.
    fs.writeFileSync(receipt, JSON.stringify({ ...state, status: "started" }), {
        flag: "wx",
        mode: 0o600,
    });
    try {
        const result = await ci.upload({
            project,
            version: values.version,
            desc: values.desc,
            robot: 1,
            setting: { useProjectConfig: true },
            onProgressUpdate() {},
        });
        save(receipt, {
            ...state,
            status: "success",
            completedAt: new Date().toISOString(),
            subPackageInfo: result.subPackageInfo,
        });
        console.log(`Upload succeeded: ${values.version}; receipt: ${receipt}`);
    } catch (error) {
        // Network failures can occur after the server accepted the package.
        save(receipt, {
            ...state,
            status: "unresolved",
            errorCode: error.code ?? error.errCode ?? null,
        });
        throw error;
    }
}

try {
    await main();
} catch (error) {
    console.error(
        String(error.message).replace(
            /wx[0-9a-f]{16}/g,
            (id) => `wx…${id.slice(-4)}`,
        ),
    );
    process.exitCode = 1;
}
