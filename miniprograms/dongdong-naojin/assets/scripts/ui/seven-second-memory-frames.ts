import {
    AssetManager,
    Rect,
    Size,
    SpriteFrame,
    Texture2D,
    assetManager,
} from "cc";
import { SEVEN_SECOND_MEMORY_BUNDLE } from "../mini-games/seven-second-memory/round.ts";

// 七秒回忆图片体积较大，放在 qimiao-pack 分包里，首次进入玩法时按需下载并缓存 Bundle。
let bundlePromise: Promise<AssetManager.Bundle> | null = null;

function loadPackBundle(): Promise<AssetManager.Bundle> {
    if (bundlePromise !== null) return bundlePromise;
    const pending = new Promise<AssetManager.Bundle>((resolve, reject) => {
        assetManager.loadBundle(SEVEN_SECOND_MEMORY_BUNDLE, (error, bundle) => {
            if (error !== null) {
                bundlePromise = null;
                reject(error);
                return;
            }
            resolve(bundle);
        });
    });
    bundlePromise = pending;
    return pending;
}

export async function loadSevenSecondMemoryFrame(
    resource: string,
): Promise<SpriteFrame> {
    const bundle = await loadPackBundle();
    const texture = await new Promise<Texture2D>((resolve, reject) => {
        bundle.load(`${resource}/texture`, Texture2D, (error, loaded) => {
            if (error) {
                reject(error);
                return;
            }
            resolve(loaded);
        });
    });
    const frame = new SpriteFrame(`seven-second-memory-${resource}`);
    frame.reset({
        texture,
        rect: new Rect(0, 0, texture.width, texture.height),
        originalSize: new Size(texture.width, texture.height),
    });
    return frame;
}
