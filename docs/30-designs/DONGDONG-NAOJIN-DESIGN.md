# 每日动动脑 游戏设计

《每日动动脑》是面向 55～75 岁用户的微信小游戏，竖屏 750×1334 设计基准，使用 Cocos Creator 3.8.8 与 TypeScript 构建。全部玩法逻辑、题目、图片与音效本地化，启动与游玩全程不依赖网络；联网能力仅作为后台增强，失败或不可用时静默降级。需求范围见 `DONGDONG-NAOJIN-REQUIREMENTS.md`。

## 客户端组织

单 Cocos Creator 工程，同一份场景、本地题目数据和 TypeScript 核心构建 Web Demo 和微信小游戏。Web Demo 用于本地调参与调试，微信构建用于开发者工具验收和发布，产物分别输出到 `build/web-mobile` 与 `build/wechatgame`。

找不同（G11）的 4 批图片拆为 `assets/fd-pack-a`（p/q）与 `assets/fd-pack-b`（r/s）两个 Bundle，运行时通过 `assetManager.loadBundle` 按需加载；微信小游戏构建后执行 `npm run pack:wechat`，把两个 Bundle 移入 `subpackages/` 并写入 `game.json` 与 `src/settings.json`，使主包保持在 4 MB 以内。

12 款玩法由统一的游戏会话调度：每局由 `GameFactory` 按随机玩法 ID 与隐藏难度创建，玩法实现只关心题目生成与交互判定，计分、音效、广告、分享与存储由平台层统一承接。新增玩法只需在 `mini-games/` 下新增模块并注册到工厂，不改动主框架。

训练音频由 `core/training-audio.ts` 统一承接：首页阶段预载 `music` bundle 中的 `shared/background-music`，点击开始训练后循环播放；胜利/失败结算分别播放 `resources/shared/audio/victory` 与 `failure`，使用独立 `AudioSource` 实例，播放结束自动销毁，不中断背景音乐。音乐与音效音量取自设置存储，修改后实时同步；退到后台暂停背景音乐，返回首页停止播放。

```text
assets/
├── scenes/start.scene
├── scripts/
│   ├── core/        game-manager、training-audio、storage-manager、event-manager
│   ├── game/        game-factory、game-session、score-manager、difficulty-manager
│   ├── mini-games/  base-game 与 G01～G12 各玩法实现
│   ├── ui/          dialog 基类、设置、排行榜、结算对话框
│   ├── platform/    wx-manager、wx-share-manager、banner-ad-manager、rank-manager、cloud-manager、image-cache-manager
│   └── data/        game-config、local-defaults、question-factory、local-question-data
├── fd-pack-a/       G11 找不同 p/q 图片（微信小游戏分包）
├── fd-pack-b/       G11 找不同 r/s 图片（微信小游戏分包）
└── resources/       本地题目、图片与音效（小写 kebab-case）
```

`start.scene` 及全部 `.meta` 由 Cocos Creator 打开工程后创建，代码骨架阶段 `assets/scenes/` 仅保留 `.gitkeep` 占位，不手工编写场景 JSON；场景名统一从常量模块取用，禁止在代码中散落场景名字符串。

## 核心契约

```typescript
type DifficultyLevel = 1 | 2 | 3 | 4 | 5;

interface GameConfig {
    gameId: string;
    difficulty: DifficultyLevel;
}

interface GameResult {
    gameId: string;
    difficulty: DifficultyLevel;
    success: boolean;
    score: number;
    duration: number;
    correctCount: number;
    totalCount: number;
    errorCount: number;
}

interface IBrainGame {
    init(config: GameConfig): void;
    start(): void;
    pause(): void;
    resume(): void;
    finish(): GameResult;
    getScore(): number;
    destroy(): void;
}

class DifficultyManager {
    static readonly MIN_LEVEL = 1;
    static readonly MAX_LEVEL = 5;

    static roll(): DifficultyLevel {
        const span = 5 - 1 + 1;
        const level = Math.floor(Math.random() * span) + 1;
        return level as DifficultyLevel;
    }

    static getMultiplier(level: DifficultyLevel): number {
        return { 1: 1.0, 2: 1.1, 3: 1.2, 4: 1.3, 5: 1.5 }[level];
    }

    static getMaxScore(level: DifficultyLevel): number {
        return Math.round(100 * DifficultyManager.getMultiplier(level));
    }
}
```

## 隐藏难度策略

难度级别 L1～L5 由本地「每日进度」驱动，仅后台生效，不向前端暴露：界面、弹窗、语音与分享文案均不得出现难度字样、星级或倍率提示。倍率与满分如下。

| 难度 | L1 | L2 | L3 | L4 | L5 |
| ---- | ---- | ---- | ---- | ---- | ---- |
| 倍率 | 1.0 | 1.1 | 1.2 | 1.3 | 1.5 |
| 满分 | 100 | 110 | 120 | 130 | 150 |

## 每日进度状态机

`assets/scripts/game/daily-progress.ts` 的 `DailyProgressManager` 决定每一局的玩法与难度，全部状态保存在本地 `StorageManager`，不请求远程、不与后端同步。

**存储字段**（键 `dongdong-naojin/daily-progress`）：

| 字段 | 类型 | 含义 |
| ---- | ---- | ---- |
| `date` | string | 上次进入游戏的本地日期 `YYYY-MM-DD`，用于判定每日重置 |
| `cycleLevel` | 1～5 | 当前周期难度等级，每日首次进入重置为 1 |
| `cleared` | GameId[] | 当前周期已成功通关的玩法 id（去重），集齐 12 种即完成一轮 |

**状态流转**：

1. **每日重置**：每次读取状态时若 `date !== 今天`，写回 `{ date: today, cycleLevel: 1, cleared: [] }`，从最简单层级 L1 重新开始。
2. **下一局决策** `nextChallenge()`：候选 = 12 种玩法中不在 `cleared` 内的项；若候选为空，说明本轮已集齐，`cycleLevel = min(cycleLevel + 1, 5)`、清空 `cleared` 并持久化（升轮），候选重置为全部 12 种；再从候选随机选 `gameId`，难度取当前 `cycleLevel`。
3. **通关登记** `markCleared(gameId)`：仅在 `GameResult.success === true` 时由游戏页调用，去重加入 `cleared` 并持久化；失败不调用、不推进。
4. **难度上限**：`cycleLevel` 达到 5 后继续通关不再提升。

**接入点**：首页 `startTraining()` 取首局挑战；`GamePageUI` 在 `finish()` 成功分支登记通关、在结算对话框与 `restart()` 中取下一局挑战。debug 手动选局（`trackProgress: false`）绕过该状态机，保持原随机行为，不污染正式进度。损坏的存储值（非法 `cycleLevel`、非法 / 重复 `cleared` 项、缺失 `date`）在读取时自动规范化，不会崩溃。

## 玩法规格与难度递进

各玩法 L1→L5 的参数递进落在 `LocalDefaults` 本地常量表，运行时按 `GameConfig.difficulty` 取值。

| 编号 | 玩法 | L1 → L5 参数 | 交互要点 |
| ---- | ---- | ---- | ---- |
| G01 | 记忆翻牌 | 2×2/40s → 2×3/45s → 3×4/60s → 4×4/75s → 4×5/90s | 翻牌配对，全部配对完成即胜利 |
| G02 | 序列回溯 | 正序3/1.0s → 正序4/0.9s → 正序5/0.8s → 倒序4/0.8s → 倒序5/0.8s | 记住点亮顺序后按序复现 |
| G03 | 舒尔特方格 | 3×3/30s → 3×3/25s → 4×4/45s → 4×4/40s → 5×5/65s | 按数字顺序点击，错点加 1 秒不判负 |
| G04 | 色彩干扰 | 2色/4题/8s → 3色/5题/7s → 混合4色/6题/6s → 5色/7题/5s → 5色/8题/4s | 按文字颜色而非文字含义选择 |
| G05 | 极限反应 | <1200 → <1000 → <850 → <750 → <600ms，3 轮取平均，L5 加假动作 | 黄灯亮后点击 |
| G06 | 数字推理 | 等差 1～3 → 等差 1～5 → 等比/隔项 → 平方/二级等差 → 斐波那契 | 选择数列下一项 |
| G07 | 心算闪电 | 20 内加减 5 题 → 6 题 → 100 内两位数 7 题 → 表内乘除 8 题 → 两步混合 9 题，45s 限时 | 选择正确答案，除法整除 |
| G08 | 色觉辨识 | 3题/12s → 4题/11s → 5题/10s → 6题/9s → 8题/8s | 选出目标色块，本地必备 10 张图，非诊断 |
| G09 | 词语速记 | 3动物 6选3/8s → 3动物/6s → 4动物 8选4/6s → 5动物 9选5/6s → 5动物 9选5/5s | 头像逐只从右侧飞入目标位置后向左侧飞出，全部出屏后立即复现名称，详见 [G09 模块设计](DONGDONG-NAOJIN-G09-WORD-RECALL.md) |
| G10 | 迷宫寻路 | 5×5/35s → 6×6/35s → 8×8/45s → 9×9/50s → 10×10/55s | 单指滑动到终点 |
| G11 | 找不同 | 3处/29s → 3处/21s → 4处/15s → 5处/9s → 5处/5s | 点击两图差异处，素材规格见 `DONGDONG-NAOJIN-ASSET-INVENTORY.md` |
| G12 | 方向反转 | 4题/9s → 5题/8s → 6题/7s → 7题/6s → 8题/5s | 上方随机初始箭头 + 顺向/逆向 90°～360° 指令，下方四个箭头选项乱序；每题仅一次机会，答错或超时本局失败，详见 [G12 模块设计](DONGDONG-NAOJIN-G12-ROTATION.md) |

## 单局流程与计分

1. 会话开始时由 `DailyProgressManager.nextChallenge()` 得到隐藏难度与下一局玩法；仅 debug 手动选局才使用 `DifficultyManager.roll()`。
2. `GameFactory.create(gameId, difficulty)` 创建玩法实例并调用 `start()`。
3. 游戏页打开设置对话框时调用 `pause()`，关闭后 `resume()`，倒计时同步暂停。
4. 结束时 `finish()` 返回 `GameResult`；`ScoreManager` 按下式计分并送入结算对话框。

```text
单局得分 = round((基础完成分 40 + 正确率 30×A + 时间 20×T + 准确度 10×P) × 难度倍率)
```

A/T/P 为 0～1 的比率。失败不扣分、不惩罚，失败结算展示鼓励文案「还得多练」并提供「继续挑战」，分数继续累计。

## 界面与适老化规范

- 全局三档字号（默认「大」）：正文 ≥ 36px，大号模式正文 44～48px；标题 ≥ 52px；弹窗标题 44～48px；辅助文字 ≥ 24px。设置即时生效并本地缓存。
- 触控热区最小 100×100px（设计稿），核心操作按钮 ≥ 140×100px，按钮间距 ≥ 24px；仅使用单击、选择、简单滑动。
- 配色：底色米白 `#FAF7F2`，文字深炭黑 `#1F1F1F`，主色暖橙 `#FF7A00` / 翠绿 `#1AAD19`；禁止低对比度灰字。
- 正确/错误反馈必须同时有图标、文字或形状变化，不得仅靠红绿区分。
- 任何页面都有明确返回/关闭入口；不得用倒计时制造焦虑，不得使用羞辱性语言。

## 对话框标准

关闭规则由 PRD 明确，`Dialog` 基类按场景区分蒙层行为。

| 对话框 | 内容 | 关闭方式 | Banner |
| ---- | ---- | ---- | ---- |
| 首页设置 | 字号、音效、音乐 | 仅「关闭」按钮，蒙层不可点 | 下方固定 |
| 游戏设置 | 同首页设置，底部增加「返回首页」 | 「关闭」或「返回首页」；返回首页直接跳转、不需二次确认，本局不结算但保留本轮累计分，打开时游戏暂停 | 下方固定 |
| 排行榜 | 好友周榜 | 仅「关闭」按钮，蒙层不可点 | 下方固定 |
| 胜利结算 | 得分与鼓励 | 无关闭按钮，蒙层不可点，底部「首页／继续挑战／分享」 | 下方固定 |
| 失败结算 | 「还得多练」与得分 | 同胜利，无独立关闭 | 下方固定 |

## 广告与分享

仅微信原生 Banner 横幅广告，无内购、无充值、无会员。首页与训练过程零广告；Banner 固定挂载于上表五类对话框下方，不随内容滚动。

分享优先使用本地内置图片与文案，后台分享配置可用时覆盖默认卡片；分享文案不得出现难度与倍率信息。分享入口：首页分享按钮与结算对话框「分享」。

## 启动页时序与生命周期

`LoadingClock` 以单调毫秒时钟计算展示进度，1000ms 到期回调只触发一次首页切换，帧更新仅负责刷新进度。首页先在启动页下层构建，启动页通过 `UIOpacity` 在 0.24 秒内淡出，过渡期间阻止输入。`LoadingUI.onDestroy()` 清除到期回调、停止时钟和 tween，销毁 `loading-root` 并清空引用，避免残留回调与节点。

## 弱后台降级

`CloudManager.call<T>(fn)` 以 3 秒超时（`Promise.race`）加 try/catch 兜底，失败返回 `null`；`warmupInBackground()` 在启动后静默预热，启动页不等待任何网络请求。

| 能力 | 可用时 | 不可用时 |
| ---- | ---- | ---- |
| 云开发 | 后台预热与积分上报 | 静默跳过，本地累计 |
| 开放数据域 | 好友周榜 | 排行榜展示本地成绩提示 |
| 分享配置 | 覆盖默认卡片 | 使用内置图与文案 |
| 色觉图片下发 | 更新 G08 图片库 | 使用本地 10 张必需图 |

弱网与后台不可用不弹错误、不阻塞启动与核心玩法。

## 本地存储

`StorageManager` 统一维护以下键，全部本机保存：

| 键 | 内容 |
| ---- | ---- |
| 设置 | 字号档位、音效音量、音乐音量 |
| 累计分 | 历史训练累计得分 |
| 每日进度 | 当日周期难度等级与已通关玩法集合（`DailyProgressManager`，键 `dongdong-naojin/daily-progress`），每日首次进入重置 |
| 本地排行 | 无开放数据域时的本地成绩记录 |
| 图片缓存 | G08 下发色觉图片（`ImageCacheManager`） |

## 性能与包体

主包 ≤ 2.5MB，总分包 ≤ 20MB，首页加载 ≤ 3s，运行 60FPS。找不同 40 组底图与差异图放入分包按需加载；题目、图片、音效全部本地，服务器零带宽压力。

## 验证边界

- `test/` 下 `node --test` 覆盖：`DifficultyManager` 等概率与倍率边界、`ScoreManager` 计分边界、各玩法纯逻辑（题目生成与判定）、`StorageManager` 读写与降级。
- 门禁命令 `npm run check`（typecheck + lint + test）通过是证据，不是行为正确的证明。
- 适老化字号、触控热区与真机分享行为由微信开发者工具与真机验收，模拟器与构建通过不代表这些事项已完成。