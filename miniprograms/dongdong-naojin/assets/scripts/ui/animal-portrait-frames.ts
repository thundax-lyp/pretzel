import { Rect, resources, Size, SpriteFrame, Texture2D } from "cc";
import {
    ANIMAL_PORTRAIT_ATLAS,
    ANIMAL_PORTRAITS,
    getAnimalPortraitRect,
} from "../data/animal-portraits.ts";

function loadAtlas(): Promise<Texture2D> {
    return new Promise((resolve, reject) => {
        resources.load(
            `${ANIMAL_PORTRAIT_ATLAS.resource}/texture`,
            Texture2D,
            (error, texture) => {
                if (error) {
                    reject(error);
                    return;
                }
                resolve(texture);
            },
        );
    });
}

export async function loadAnimalPortraitFrames(): Promise<
    ReadonlyMap<string, SpriteFrame>
> {
    const texture = await loadAtlas();
    const frames = new Map<string, SpriteFrame>();
    ANIMAL_PORTRAITS.forEach((portrait) => {
        const { x, y, width, height } = getAnimalPortraitRect(portrait);
        const frame = new SpriteFrame(`animal-portrait-${portrait.id}`);
        frame.reset({
            texture,
            rect: new Rect(x, y, width, height),
            originalSize: new Size(width, height),
        });
        frames.set(portrait.id, frame);
    });
    return frames;
}
