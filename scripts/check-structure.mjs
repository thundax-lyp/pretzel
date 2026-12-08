import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const toolRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
);
const root = process.argv[2] ? path.resolve(process.argv[2]) : toolRoot;
const errors = [];
const skip = new Set([
    ".git",
    ".idea",
    "node_modules",
    "target",
    "dist",
    "backup",
    "logs",
    "storage",
    ".secrets",
    "build",
    "library",
    "local",
    "native",
    "profiles",
    "temp",
]);
const unityProjects = new Set();
const unityDirectories = new Set([
    "Assets",
    "Assets/Editor",
    "Assets/Editor/WeChat",
    "Assets/Plugins",
    "Assets/Resources",
    "Assets/Resources/Classic",
    "Assets/Resources/Faces",
    "Assets/Resources/Home",
    "Assets/Resources/Result",
    "Assets/Scenes",
    "Assets/WX-WASM-SDK-V3",
    "Assets/WX-WASM-SDK-V3/Editor",
    "Packages",
    "ProjectSettings",
]);
const unityLocalDirectories = new Set([
    "Library",
    "Logs",
    "Temp",
    "UserSettings",
    "TextToolDatas",
    "Packages/com.qq.weixin.minigame",
    "Assets/WX-WASM-SDK-V3/Runtime",
]);
function files(directory) {
    return fs
        .readdirSync(directory, { withFileTypes: true })
        .flatMap((item) => {
            if (skip.has(item.name)) return [];
            const full = path.join(directory, item.name);
            const [scope, project, ...relative] = path
                .relative(root, full)
                .split(path.sep);
            const unityPath =
                scope === "miniprograms" && unityProjects.has(project)
                    ? relative.join("/")
                    : "";
            if (unityLocalDirectories.has(unityPath)) return [];
            if (
                item.isDirectory() &&
                !unityDirectories.has(unityPath) &&
                !/^\.?[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.name)
            ) {
                fail(full, "use kebab-case custom directory names");
            }
            return item.isDirectory() ? files(full) : [full];
        });
}
function fail(file, message) {
    errors.push(`${path.relative(root, file)}: ${message}`);
}
const isDirectory = (file) =>
    fs.statSync(file, { throwIfNoEntry: false })?.isDirectory();
const isFile = (file) => fs.statSync(file, { throwIfNoEntry: false })?.isFile();

const cocosProjects = new Set();
const miniprogramsRoot = path.join(root, "miniprograms");
if (!isDirectory(miniprogramsRoot)) {
    fail(miniprogramsRoot, "missing WeChat applications directory");
} else {
    for (const entry of fs.readdirSync(miniprogramsRoot, {
        withFileTypes: true,
    })) {
        if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
        const game = path.join(miniprogramsRoot, entry.name);
        if (
            !entry.isDirectory() ||
            !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.name)
        ) {
            fail(game, "use a kebab-case project directory under miniprograms");
            continue;
        }
        if (isFile(path.join(game, "app.json"))) {
            const config = path.join(game, "project.config.json");
            try {
                if (
                    JSON.parse(fs.readFileSync(config, "utf8")).compileType !==
                    "miniprogram"
                )
                    fail(
                        game,
                        "set project.config.json compileType to miniprogram",
                    );
            } catch {
                fail(game, "missing or invalid project.config.json");
            }
            if (
                (!isFile(path.join(game, "app.ts")) &&
                    !isFile(path.join(game, "app.js"))) ||
                !isDirectory(path.join(game, "pages"))
            )
                fail(game, "missing native app entry or pages directory");
            continue;
        }
        if (isFile(path.join(game, "ProjectSettings", "ProjectVersion.txt"))) {
            unityProjects.add(entry.name);
            if (!isFile(path.join(game, "package.json")))
                fail(game, "missing game package.json");
            if (!isFile(path.join(game, "Packages", "manifest.json")))
                fail(game, "missing Unity Packages/manifest.json");
            if (!isDirectory(path.join(game, "Assets", "Scenes")))
                fail(game, "missing Unity Assets/Scenes directory");
            continue;
        }
        cocosProjects.add(entry.name);
        if (!isFile(path.join(game, "package.json")))
            fail(game, "missing game package.json");
        if (!isDirectory(path.join(game, "assets", "scenes")))
            fail(game, "missing Cocos assets/scenes directory");
    }
}
for (const retired of ["admin-web", "frontend", "miniprogram"]) {
    const directory = path.join(root, retired);
    if (fs.existsSync(directory))
        fail(directory, "place game applications in miniprograms/<game>");
}
const all = files(root);
const unsupportedGameImage =
    /\.(?:apng|avif|bmp|cur|dds|exr|gif|hdr|heic|heif|ico|jpe?g|jxl|ktx2?|pvr|psd|tga|tiff?|webp)(?:\.meta)?$/i;
for (const file of all) {
    const parts = path.relative(root, file).split(path.sep);
    const name = path.basename(file);
    if (
        parts[0] === "miniprograms" &&
        cocosProjects.has(parts[1]) &&
        unsupportedGameImage.test(name)
    ) {
        fail(file, "use .png or .svg for game images");
    }
    if (
        parts[0] === "miniprograms" &&
        cocosProjects.has(parts[1]) &&
        parts[2] === "assets" &&
        parts.length > 3 &&
        !name.startsWith(".") &&
        !/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.(?:d\.ts|[a-z0-9]+))?(?:\.meta)?$/.test(
            name,
        )
    ) {
        fail(file, "use lowercase kebab-case Cocos asset filenames");
    }
    if (!file.endsWith(".scene")) continue;
    const assets = parts.lastIndexOf("assets");
    if (assets >= 0 && parts[assets + 1] === "scenes") {
        const game = path.join(root, ...parts.slice(0, assets));
        if (
            path.dirname(game) !== miniprogramsRoot ||
            !cocosProjects.has(path.basename(game))
        )
            fail(game, "place Cocos game applications in miniprograms/<game>");
    }
}
const localMarkdownLinks = /(!?)\[[^\n\]]*\]\(([^)]+)\)/g;
for (const file of all.filter((name) => path.basename(name) === "AGENTS.md")) {
    for (const [, image, link] of fs
        .readFileSync(file, "utf8")
        .matchAll(localMarkdownLinks)) {
        if (image || /^(https?:|#)/.test(link)) continue;
        if (path.basename(link.split("#")[0]) === "README.md") {
            fail(file, "README.md must stay out of Agent document routing");
        }
    }
}
const docsRoot = path.join(root, "docs");
const docsIndex = path.join(docsRoot, "INDEX.md");
if (!isFile(docsIndex)) fail(docsIndex, "missing document navigation entry");
const indexedDocs = new Set();
const humanDocs = path.join(docsRoot, "60-human") + path.sep;
for (const file of all.filter(
    (name) =>
        name.endsWith(".md") &&
        name.startsWith(docsRoot + path.sep) &&
        path.basename(name) !== "README.md",
)) {
    if (
        !/^(?:AGENTS|README|[A-Z0-9]+(?:-[A-Z0-9]+)*)\.md$/.test(
            path.basename(file),
        )
    )
        fail(file, "use uppercase English document filenames");
    const links = fs.readFileSync(file, "utf8").matchAll(localMarkdownLinks);
    for (const [, image, link] of links) {
        if (/^(https?:|#)/.test(link)) continue;
        const target = path.resolve(path.dirname(file), link.split("#")[0]);
        if (!fs.existsSync(target))
            fail(file, `missing document target: ${link}`);
        if (image && /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(target))
            continue;
        if (file !== docsIndex) {
            fail(
                file,
                "leaf documents must not maintain cross-document navigation",
            );
        } else if (
            target.startsWith(humanDocs) ||
            path.basename(target) === "README.md"
        ) {
            fail(file, "human work materials must stay out of docs/INDEX.md");
        } else if (target.startsWith(docsRoot + path.sep)) {
            indexedDocs.add(target);
        }
    }
}
for (const file of all.filter(
    (name) =>
        name.startsWith(docsRoot + path.sep) &&
        name.endsWith(".md") &&
        name !== docsIndex &&
        path.basename(name) !== "README.md" &&
        !name.startsWith(humanDocs),
)) {
    if (!indexedDocs.has(file))
        fail(file, "document is missing from docs/INDEX.md");
}
if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
} else {
    console.log(
        "Structure lint passed: custom directory names, WeChat project directories, Cocos asset filenames and document tree.",
    );
}
