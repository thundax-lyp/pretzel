import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const checker = fileURLToPath(
    new URL("./check-structure.mjs", import.meta.url),
);
function fixture(t, entries = {}) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "pretzel-structure-"));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const files = {
        "docs/INDEX.md": "[命名](00-governance/NAMING-RULES.md)\n",
        "docs/00-governance/NAMING-RULES.md": "# Naming\n",
        "miniprograms/sample-game/package.json": "{}\n",
        "miniprograms/sample-game/assets/scenes/start.scene": "[]\n",
        ...entries,
    };
    for (const [name, text] of Object.entries(files)) {
        if (text === null) continue;
        const file = path.join(root, name);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, text);
    }
    return spawnSync(process.execPath, [checker, root], { encoding: "utf8" });
}

test("accepts a tree of documents and a game application", (t) => {
    assert.equal(fixture(t).status, 0);
});

test("accepts kebab-case directories and skips tool-managed directories", (t) => {
    const result = fixture(t, {
        "miniprograms/sample-game/cloud-functions/sample-function/index.js": "",
        "miniprograms/sample-game/build/generatedDirectory/index.js": "",
        "node_modules/vendorPackage/index.js": "",
        ".idea/shelf/LocalChanges/data.xml": "",
        ".agents/skills/sample-skill/SKILL.md": "",
    });
    assert.equal(result.status, 0, result.stderr);
});

test("rejects non-kebab-case custom directories at every depth", (t) => {
    const invalidNames = [
        "customDirectory",
        "custom_directory",
        "Custom-directory",
        "custom--directory",
        "custom.directory",
        "custom directory",
    ];
    const entries = Object.fromEntries([
        ["RootDirectory/index.js", ""],
        ...invalidNames.map((name) => [
            `miniprograms/sample-game/assets/scripts/${name}/index.js`,
            "",
        ]),
    ]);
    const result = fixture(t, entries);
    assert.equal(result.status, 1);
    for (const name of ["RootDirectory", ...invalidNames]) {
        assert.ok(
            result.stderr.includes(
                `${name}: use kebab-case custom directory names`,
            ),
            result.stderr,
        );
    }
});

test("checks native WeChat project structure without Cocos assets", (t) => {
    const entries = {
        "miniprograms/sample-tool/project.config.json":
            '{"compileType":"miniprogram"}',
        "miniprograms/sample-tool/app.json": '{"pages":["pages/index/index"]}',
        "miniprograms/sample-tool/app.ts": "App({});",
        "miniprograms/sample-tool/pages/index/index.wxml": "<view />",
    };
    const valid = fixture(t, entries);
    assert.equal(valid.status, 0, valid.stderr);
    const invalid = fixture(t, {
        ...entries,
        "miniprograms/sample-tool/project.config.json":
            '{"compileType":"game"}',
        "miniprograms/sample-tool/app.ts": null,
    });
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, /compileType to miniprogram/);
    assert.match(invalid.stderr, /missing native app entry or pages directory/);
});

test("checks game names and required Cocos project paths", (t) => {
    const result = fixture(t, {
        "miniprograms/Bad_Project/package.json": "{}\n",
        "miniprograms/missing-manifest/assets/scenes/start.scene": "[]\n",
        "miniprograms/missing-scenes/package.json": "{}\n",
    });
    assert.equal(result.status, 1);
    assert.match(
        result.stderr,
        /Bad_Project: use a kebab-case project directory/,
    );
    assert.match(result.stderr, /missing-manifest: missing game package\.json/);
    assert.match(result.stderr, /missing-scenes: missing Cocos assets\/scenes/);
});

test("accepts lowercase kebab-case Cocos asset and sidecar filenames", (t) => {
    const result = fixture(t, {
        "miniprograms/sample-game/assets/home/animals-action-01.png": "",
        "miniprograms/sample-game/assets/home/animals-action-01.png.meta": "",
        "miniprograms/sample-game/assets/home.meta": "",
        "miniprograms/sample-game/assets/resources/shared/button-press.mp3": "",
        "miniprograms/sample-game/assets/scripts/creator-env.d.ts": "",
        "miniprograms/sample-game/assets/.DS_Store": "",
        "miniprograms/sample-game/build/Generated_Asset.png": "",
    });
    assert.equal(result.status, 0, result.stderr);
});

test("game images use PNG, JPG or SVG, including packaged share images", (t) => {
    const files = {
        "miniprograms/sample-game/assets/art/table.png": "",
        "miniprograms/sample-game/assets/art/photo.jpg": "",
        "miniprograms/sample-game/assets/art/photo.jpg.meta": "",
        "miniprograms/sample-game/assets/art/tile.svg": "",
        "miniprograms/sample-game/assets/art/tile.svg.meta": "",
        "miniprograms/sample-game/share/game-invite.png": "",
        "miniprograms/sample-game/share/game-invite.jpeg": "",
        "miniprograms/sample-game/build/generated.webp": "",
        "docs/00-governance/assets/screenshot.jpg": "",
    };
    assert.equal(fixture(t, files).status, 0);

    const result = fixture(t, {
        ...files,
        "miniprograms/sample-game/assets/art/tile.webp": "",
        "miniprograms/sample-game/assets/art/icon.gif": "",
        "miniprograms/sample-game/share/game-invite.webp": "",
    });
    assert.equal(result.status, 1);
    for (const name of ["tile.webp", "icon.gif", "game-invite.webp"]) {
        assert.ok(
            result.stderr.includes(
                `${name}: use .png, .jpg or .svg for game images`,
            ),
            result.stderr,
        );
    }
});

test("rejects non-kebab-case Cocos asset and sidecar filenames", (t) => {
    const names = [
        "tileMatch.mp3",
        "tile_match.png",
        "Tile-match.png.meta",
        "tile-match.PNG",
    ];
    const result = fixture(
        t,
        Object.fromEntries(
            names.map((name) => [
                `miniprograms/sample-game/assets/art/${name}`,
                "",
            ]),
        ),
    );
    assert.equal(result.status, 1);
    for (const name of names) {
        assert.ok(
            result.stderr.includes(
                `${name}: use lowercase kebab-case Cocos asset filenames`,
            ),
            result.stderr,
        );
    }
});

test("rejects Cocos scenes outside a direct game directory", (t) => {
    const result = fixture(t, {
        "apps/other-game/assets/scenes/start.scene": "[]\n",
        "miniprograms/sample-game/nested/assets/scenes/start.scene": "[]\n",
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /other-game: place Cocos game applications/);
    assert.match(result.stderr, /nested: place Cocos game applications/);
});

test("requires the document navigation entry", (t) => {
    const result = fixture(t, { "docs/INDEX.md": null });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /INDEX\.md: missing document navigation entry/);
});
test("rejects retired frontend application locations", (t) => {
    const result = fixture(t, {
        "admin-web/package.json": "{}\n",
        "frontend/admin/package.json": "{}\n",
        "miniprogram/app.json": "{}\n",
        "frontend/miniprograms/old-game/package.json": "{}\n",
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /frontend: place game applications/);
});
test("rejects cross references in document leaves", (t) => {
    const result = fixture(t, {
        "docs/00-governance/NAMING-RULES.md": "[其他规范](../INDEX.md)\n",
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /leaf documents/);
});

test("validates inline local images without adding document navigation", (t) => {
    const page = {
        "docs/00-governance/NAMING-RULES.md": "![示例](assets/EXAMPLE.png)\n",
    };
    const image = "docs/00-governance/assets/EXAMPLE.png";
    assert.equal(fixture(t, { ...page, [image]: "sample image" }).status, 0);
    const missing = fixture(t, page);
    assert.equal(missing.status, 1);
    assert.match(
        missing.stderr,
        /missing document target: assets\/EXAMPLE.png/,
    );
    assert.doesNotMatch(missing.stderr, /leaf documents/);
});

test("keeps human work materials outside the navigation", (t) => {
    const draft = { "docs/60-human/DRAFT.md": "# Draft\n" };
    assert.equal(fixture(t, draft).status, 0);
    const indexed = fixture(t, {
        ...draft,
        "docs/INDEX.md":
            "[命名](00-governance/NAMING-RULES.md)\n[草稿](60-human/DRAFT.md)\n",
    });
    assert.notEqual(indexed.status, 0);
    assert.match(indexed.stderr, /human work materials must stay out/);
});

test("excludes human README files from the Agent index", (t) => {
    const readmes = {
        "docs/README.md": "[Human guide](../README.md)\n",
        "README.md": "# Human guide\n",
    };
    assert.equal(fixture(t, readmes).status, 0);
    const indexed = fixture(t, {
        ...readmes,
        "docs/INDEX.md":
            "[命名](00-governance/NAMING-RULES.md)\n[人类指南](../README.md)\n",
    });
    assert.equal(indexed.status, 1);
    assert.match(indexed.stderr, /human work materials must stay out/);
});

test("rejects README links in nested Agent instructions", (t) => {
    const result = fixture(t, {
        "miniprograms/sample-game/AGENTS.md": "[使用说明](README.md#start)\n",
        "miniprograms/sample-game/README.md": "# 使用说明\n",
    });
    assert.equal(result.status, 1);
    assert.match(
        result.stderr,
        /AGENTS\.md: README\.md must stay out of Agent document routing/,
    );
});

test("accepts Unity engine directories without accepting custom directory names", (t) => {
    const files = {
        "miniprograms/sample-u3d/package.json": "{}",
        "miniprograms/sample-u3d/ProjectSettings/ProjectVersion.txt":
            "m_EditorVersion: 2022.3.62t19",
        "miniprograms/sample-u3d/Packages/manifest.json": "{}",
        "miniprograms/sample-u3d/Assets/Scenes/Start.unity": "",
        "miniprograms/sample-u3d/Packages/com.qq.weixin.minigame/VendorAssets/sdk.js":
            "",
    };
    const valid = fixture(t, files);
    assert.equal(valid.status, 0, valid.stderr);
    const invalid = fixture(t, {
        ...files,
        "miniprograms/sample-u3d/Assets/CustomAssets/index.js": "",
    });
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, /CustomAssets: use kebab-case/);
});
