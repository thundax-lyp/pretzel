export const ANIMAL_PORTRAIT_ATLAS = {
    resource: "memory-flip/animal-portraits",
    width: 512,
    height: 640,
    rows: 5,
    columns: 4,
} as const;

export interface AnimalPortrait {
    id: string;
    name: string;
    row: number;
    column: number;
}

export interface AnimalPortraitRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

export const ANIMAL_PORTRAITS: readonly AnimalPortrait[] = [
    { id: "snake", name: "蛇", row: 0, column: 0 },
    { id: "frog", name: "青蛙", row: 0, column: 1 },
    { id: "crab", name: "螃蟹", row: 0, column: 2 },
    { id: "dinosaur", name: "霸王龙", row: 0, column: 3 },
    { id: "pig", name: "猪", row: 1, column: 0 },
    { id: "elephant", name: "大象", row: 1, column: 1 },
    { id: "whale", name: "鲸鱼", row: 1, column: 2 },
    { id: "lion", name: "狮子", row: 1, column: 3 },
    { id: "tiger", name: "老虎", row: 2, column: 0 },
    { id: "rabbit", name: "小白兔", row: 2, column: 1 },
    { id: "panda", name: "大熊猫", row: 2, column: 2 },
    { id: "donkey", name: "驴", row: 2, column: 3 },
    { id: "dog", name: "哈士奇", row: 3, column: 0 },
    { id: "skunk", name: "平头哥", row: 3, column: 1 },
    { id: "raccoon", name: "小浣熊", row: 3, column: 2 },
    { id: "frog-prince", name: "金蛙", row: 3, column: 3 },
    { id: "giraffe", name: "长颈鹿", row: 4, column: 0 },
    { id: "penguin", name: "企鹅", row: 4, column: 1 },
    { id: "fox", name: "狐狸", row: 4, column: 2 },
    { id: "chick", name: "鸡", row: 4, column: 3 },
];

export function getAnimalPortraitRect(
    portrait: Pick<AnimalPortrait, "row" | "column">,
): AnimalPortraitRect {
    const width = ANIMAL_PORTRAIT_ATLAS.width / ANIMAL_PORTRAIT_ATLAS.columns;
    const height = ANIMAL_PORTRAIT_ATLAS.height / ANIMAL_PORTRAIT_ATLAS.rows;
    return {
        x: portrait.column * width,
        y: portrait.row * height,
        width,
        height,
    };
}
