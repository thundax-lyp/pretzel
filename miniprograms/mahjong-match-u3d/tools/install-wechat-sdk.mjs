import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const revision = "d6532c781be49eb3e6ce1673d863ff48fc98f5bb";
const expectedHash =
    "18eef517178c33aab2b8b5944ddfb9aace45c9f9661d358e3322de27ddfca60a";
const packages = fileURLToPath(new URL("../Packages/", import.meta.url));
const destination = path.join(packages, "com.qq.weixin.minigame");

if (!fs.existsSync(destination)) {
    const scratch = fs.mkdtempSync(path.join(packages, ".wechat-sdk-"));
    try {
        const archive = process.argv[2] ?? path.join(scratch, "sdk.tar.gz");
        if (!process.argv[2]) {
            execFileSync(
                "curl",
                [
                    "--fail",
                    "--silent",
                    "--show-error",
                    "--location",
                    "--retry",
                    "2",
                    "https://codeload.github.com/wechat-miniprogram/minigame-tuanjie-transform-sdk/tar.gz/" +
                        revision,
                    "--output",
                    archive,
                ],
                { stdio: "inherit" },
            );
        }
        const hash = createHash("sha256")
            .update(fs.readFileSync(archive))
            .digest("hex");
        if (hash !== expectedHash)
            throw new Error("WeChat SDK archive checksum mismatch");
        const contents = path.join(scratch, "sdk");
        fs.mkdirSync(contents);
        execFileSync("tar", [
            "-xzf",
            archive,
            "--strip-components",
            "1",
            "-C",
            contents,
        ]);
        fs.renameSync(contents, destination);
    } finally {
        fs.rmSync(scratch, { recursive: true, force: true });
    }
}
const sdk = JSON.parse(
    fs.readFileSync(path.join(destination, "package.json"), "utf8"),
);
if (sdk.name !== "com.qq.weixin.minigame" || sdk.version !== "0.1.35")
    throw new Error("Expected WeChat conversion SDK 0.1.35");
console.log("WeChat conversion SDK 0.1.35 is ready.");
