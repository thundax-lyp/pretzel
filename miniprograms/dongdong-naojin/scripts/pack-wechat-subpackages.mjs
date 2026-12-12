import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// 构建后将玩法图片 Bundle 转为微信小游戏分包，降低主包体积。
// 用法：Cocos 构建 wechatgame 后执行 node scripts/pack-wechat-subpackages.mjs
const project = fileURLToPath(new URL("../", import.meta.url));
const output = path.resolve(
    process.argv[2] ?? path.join(project, "build", "wechatgame"),
);
const bundles = ["fd-pack-a", "fd-pack-b", "qimiao-pack"];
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

// 注册并复制开放数据域：好友周榜/历史榜读取 mgrank 与 mgrank_total。
const openDataSource = path.join(project, "open-data");
if (!fs.existsSync(path.join(openDataSource, "index.js"))) {
    throw new Error(`Missing open-data/index.js at ${openDataSource}`);
}
const openDataTarget = path.join(output, "open-data");
fs.rmSync(openDataTarget, { recursive: true, force: true });
fs.cpSync(openDataSource, openDataTarget, { recursive: true });
gameConfig.openDataContext = "open-data";

// 注入微信云开发环境 ID，历史榜上传依赖该配置；未设置时客户端降级为保留本地队列。
const cloudEnv = process.env.DONGDONG_NAOJIN_WECHAT_CLOUD_ENV?.trim();
const gameJsPath = path.join(output, "game.js");
if (cloudEnv && fs.existsSync(gameJsPath)) {
    const marker = "GameGlobal.dongdongNaiojinCloudEnv";
    const original = fs.readFileSync(gameJsPath, "utf8");
    const body = original
        .split("\n")
        .filter((line) => !line.includes(marker))
        .join("\n");
    fs.writeFileSync(
        gameJsPath,
        `GameGlobal.dongdongNaiojinCloudEnv = ${JSON.stringify(cloudEnv)};\n${body}`,
    );
}

// 分享封面放入代码包根目录：微信对网络 imageUrl 支持不稳定，本地路径最可靠。
const shareImage = path.join(project, "share", "share-card.png");
if (fs.existsSync(shareImage)) {
    fs.copyFileSync(shareImage, path.join(output, "share-card.png"));
}

// 复制云函数源码并声明 cloudfunctionRoot，便于在开发者工具中直接上传部署。
const cloudSource = path.join(project, "cloud-functions");
if (fs.existsSync(cloudSource)) {
    const cloudTarget = path.join(output, "cloud-functions");
    fs.rmSync(cloudTarget, { recursive: true, force: true });
    fs.cpSync(cloudSource, cloudTarget, {
        recursive: true,
        filter: (src) => !src.split(path.sep).includes("node_modules"),
    });
}
const projectConfigPath = path.join(output, "project.config.json");
if (fs.existsSync(projectConfigPath)) {
    const projectConfig = JSON.parse(
        fs.readFileSync(projectConfigPath, "utf8"),
    );
    projectConfig.cloudfunctionRoot = "cloud-functions/";
    fs.writeFileSync(
        projectConfigPath,
        JSON.stringify(projectConfig, null, 4) + "\n",
    );
}

fs.writeFileSync(gameConfigPath, JSON.stringify(gameConfig, null, 4) + "\n");
fs.writeFileSync(settingsPath, JSON.stringify(settings));

// 关闭 Cocos 启动页：构建选项 useSplashScreen 未生效时兜底，
// 让 game.js 中的 firstScreen.start / setProgress / end 立即完成，不再渲染 Cocos logo。
const firstScreenPath = path.join(output, "first-screen.js");
if (fs.existsSync(firstScreenPath)) {
    fs.writeFileSync(
        firstScreenPath,
        [
            "// 由 scripts/pack-wechat-subpackages.mjs 生成：关闭 Cocos 启动页。",
            "const done = () => Promise.resolve();",
            "module.exports = { start: done, end: done, setProgress: done };",
            "",
        ].join("\n"),
    );
}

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
