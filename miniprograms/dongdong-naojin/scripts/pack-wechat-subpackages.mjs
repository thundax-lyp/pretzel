import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// 构建后将找不同 Bundle 转为微信小游戏分包，降低主包体积。
// 用法：Cocos 构建 wechatgame 后执行 node scripts/pack-wechat-subpackages.mjs
const project = fileURLToPath(new URL("../", import.meta.url));
const output = path.resolve(
    process.argv[2] ?? path.join(project, "build", "wechatgame"),
);
const bundles = ["fd-pack-a", "fd-pack-b"];
const mainLimit = 4_000_000;
const totalLimit = 30_000_000;

const gameConfigPath = path.join(output, "game.json");
const settingsPath = path.join(output, "src", "settings.json");
if (!fs.existsSync(gameConfigPath) || !fs.existsSync(settingsPath)) {
    throw new Error(
        `Missing WeChat build output at ${output}; build the wechatgame platform first`,
    );
}

const gameConfig = JSON.parse(fs.readFileSync(gameConfigPath, "utf8"));
const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
gameConfig.subpackages ??= [];
settings.assets ??= {};
settings.assets.subpackages ??= [];

for (const name of bundles) {
    const source = path.join(output, "assets", name);
    const root = `subpackages/${name}`;
    const dest = path.join(output, root);
    if (fs.existsSync(source)) {
        fs.rmSync(dest, { recursive: true, force: true });
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.renameSync(source, dest);
        const indexJs = path.join(dest, "index.js");
        if (fs.existsSync(indexJs)) {
            fs.renameSync(indexJs, path.join(dest, "game.js"));
        }
    }
    if (!fs.existsSync(dest)) {
        throw new Error(
            `Bundle "${name}" is neither in assets/ nor subpackages/; check the bundle meta and rebuild`,
        );
    }
    if (!gameConfig.subpackages.some((entry) => entry.name === name)) {
        gameConfig.subpackages.push({ name, root: `${root}/` });
    }
    if (!settings.assets.subpackages.includes(name)) {
        settings.assets.subpackages.push(name);
    }
}

fs.writeFileSync(gameConfigPath, JSON.stringify(gameConfig, null, 4) + "\n");
fs.writeFileSync(settingsPath, JSON.stringify(settings));

const subpackageRoots = gameConfig.subpackages.map((entry) =>
    path.resolve(output, entry.root),
);
const files = fs
    .readdirSync(output, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile());
let mainBytes = 0;
let totalBytes = 0;
for (const file of files) {
    const filename = path.join(file.parentPath, file.name);
    const size = fs.statSync(filename).size;
    totalBytes += size;
    if (
        !subpackageRoots.some(
            (root) => filename === root || filename.startsWith(root + path.sep),
        )
    ) {
        mainBytes += size;
    }
}

for (const [label, size, limit] of [
    ["main package", mainBytes, mainLimit],
    ["total package", totalBytes, totalLimit],
]) {
    console.log(
        `WeChat ${label}: ${(size / 1024 / 1024).toFixed(2)} MB (${size} / ${limit} bytes)`,
    );
}
if (mainBytes > mainLimit) {
    throw new Error(
        `WeChat main package is ${mainBytes} bytes, exceeding the ${mainLimit}-byte limit`,
    );
}
if (totalBytes > totalLimit) {
    throw new Error(
        `WeChat total package is ${totalBytes} bytes, exceeding the ${totalLimit}-byte limit`,
    );
}
console.log(`Subpackages: ${bundles.join(", ")}`);
