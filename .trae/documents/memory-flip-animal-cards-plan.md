# 记忆翻牌动物头像卡牌改造计划

## Context

当前 G01 记忆翻牌使用 `1`～`9` 和 `★` 作为牌组内容，卡牌正面由 `Label` 直接绘制文本。用户要求完全改用 `docs/99-newgame/assets/imageiconlist/4leg.png` 与 `0leg.png` 中的动物头像，同时保持翻牌、匹配、成功配对状态和全部完成判定不变，并保证不同屏幕下图片完整、等比、可加载。

两个 PNG 实际均为带边框和说明区的头像图集：`4leg.png` 为 1536×1024，`0leg.png` 为 2128×739。实施时按实际像素区域裁出单个头像，不能把整图或说明区贴到卡牌上。

## 实施方案

1. **将指定素材纳入 Cocos 本地资源**
    - 将两个原始 PNG 复制到 `miniprograms/dongdong-naojin/assets/resources/memory-flip/`，由 Creator 导入并生成对应 `.meta`。
    - 通过 `resources.load("memory-flip/4leg/texture", Texture2D)` 和对应 `0leg` 路径加载，确保 Web 与微信构建均包含资源，不使用网络地址或 docs 运行时路径。

2. **用稳定动物 ID 替换数字牌组内容**
    - 修改 `assets/scripts/mini-games/memory-flip/deck.ts`：删除数字、星号及旧 `FLIP_SYMBOLS`，定义 10 种动物图案及各自图集裁切信息；两个来源交错排列，使各难度都使用两类素材。
    - `buildDeck()` 继续返回每个 ID 恰好两张并使用现有 Fisher–Yates 洗牌，只把文本符号改为 `pig`、`snake` 等语义 ID。
    - 保持 `memory-flip-game.ts` 不变，继续使用 ID 相等判定匹配、记录配对数并通过 `isSolved()` 判定完成。

3. **预加载图集后再开始本局**
    - 修改 `assets/scripts/ui/game-page.ts` 的 G01 启动路径：两张图集均加载并生成头像 `SpriteFrame` 后，才创建 `MemoryFlipBoard`、调用 `game.start()` 和启动计时。
    - 加载失败沿用“玩法加载失败”反馈；为异步开局增加局次标识，在重开、返回或销毁后忽略过期加载结果，避免旧棋盘复活或重复计时。
    - 其他玩法启动路径不变。

4. **卡牌正面改为等比动物头像**
    - 修改 `assets/scripts/ui/memory-flip-board.ts`：正面文本 `Label` 改为 `Sprite`，背面继续使用原来的 `?`，保留现有卡牌背景、点击反馈、抖动、延迟翻回和成功标记。
    - 按图集实际像素坐标为每个头像建立独立 `SpriteFrame`，裁切排除网格线、边框和底部说明区。
    - 使用 `Sprite.SizeMode.CUSTOM`，根据头像原始长宽比和卡内可用区域计算 contain 尺寸，居中显示并留边；禁止直接拉成方形。
    - 保留 `dispose()` 对翻回计时器的清理，棋盘节点仍由现有页面生命周期统一销毁。

5. **更新测试与现有契约文档**
    - 扩充 `test/memory-flip-deck.test.mjs`：验证 ID 唯一、每张恰好两张、两种图集均被使用、裁切区域合法，以及生产牌组不存在数字或星号内容。
    - 继续运行 `test/memory-flip.test.mjs`，验证匹配、误配翻回、完成、计分和超时行为未回归。
    - 更新 `docs/01-requirements/DONGDONG-NAOJIN-REQUIREMENTS.md` 与 `docs/30-designs/DONGDONG-NAOJIN-ASSET-INVENTORY.md` 中“生活物品、40 张图案”的旧定义，改为当前两个动物图集的本地资源方案；不新建额外说明文档。

## 验证

1. 在 `miniprograms/dongdong-naojin` 运行 `npm run check`，覆盖 TypeScript、ESLint 和全部单元测试。
2. 使用 Cocos Creator 生成 Web 构建，确认两张图集进入构建产物，运行时请求路径成功且无 404、资源解析或销毁节点回调错误。
3. 在 iPhone SE、iPhone 14 Pro、Pixel 7 等浏览器设备规格下检查低难度与最高难度：所有翻开的卡牌均显示指定动物头像，无数字或星号残留；头像不越界、不拉伸，图集边框和说明文字不进入卡面。
4. 通过真实运行中的牌组 ID 点击验证一次误配翻回、一次成功配对及整局完成；核对配对计数和完成弹窗。
5. 覆盖加载期间返回/重开及连续进入 G01，确认不会出现旧局棋盘、重复计时或加载失败后仍开局。浏览器多规格验证不冒充实体真机测试。
