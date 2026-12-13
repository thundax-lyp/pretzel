# 都来动动脑 游戏设计

《都来动动脑》是面向 55～75 岁用户的微信小游戏，竖屏 750×1334 设计基准，使用 Cocos Creator 3.8.8 与 TypeScript 构建。全部玩法逻辑、题目、图片与音效本地化，启动与游玩全程不依赖网络；联网能力仅作为后台增强，失败或不可用时静默降级。需求范围见 `DONGDONG-NAOJIN-REQUIREMENTS.md`。

## 客户端组织

单 Cocos Creator 工程，同一份场景、本地题目数据和 TypeScript 核心构建 Web Demo 和微信小游戏。Web Demo 用于本地调参与调试，微信构建用于开发者工具验收和发布，产物分别输出到 `build/web-mobile` 与 `build/wechatgame`。

14 款玩法由统一的游戏会话调度：每局由 `GameFactory` 按随机玩法 ID 与隐藏难度创建，玩法实现只关心题目生成与交互判定，计分、音效、广告、分享与存储由平台层统一承接。新增玩法只需在 `mini-games/` 下新增模块并注册到工厂，不改动主框架。

训练音频由 `core/training-audio.ts` 统一承接：首页阶段预载 `music` bundle 中的 `shared/background-music`，点击开始训练后循环播放；胜利/失败结算分别播放 `resources/shared/audio/victory` 与 `failure`，使用独立 `AudioSource` 实例，播放结束自动销毁，不中断背景音乐。音乐与音效音量取自设置存储，修改后实时同步；退到后台暂停背景音乐，返回首页停止播放。

```text
assets/
├── scenes/start.scene
├── scripts/
│   ├── core/        game-manager、training-audio、storage-manager、event-manager
│   ├── game/        game-factory、game-session、score-manager、difficulty-manager
│   ├── mini-games/  base-game 与 G01～G14 各玩法实现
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

| 难度 | L1  | L2  | L3  | L4  | L5  |
| ---- | --- | --- | --- | --- | --- |
| 倍率 | 1.0 | 1.1 | 1.2 | 1.3 | 1.5 |
| 满分 | 100 | 110 | 120 | 130 | 150 |

## 每日进度状态机

`assets/scripts/game/daily-progress.ts` 的 `DailyProgressManager` 决定每一局的玩法与难度，全部状态保存在本地 `StorageManager`，不请求远程、不与后端同步。

**存储字段**（键 `dongdong-naojin/daily-progress`）：

| 字段         | 类型     | 含义                                                      |
| ------------ | -------- | --------------------------------------------------------- |
| `date`       | string   | 上次进入游戏的本地日期 `YYYY-MM-DD`，用于判定每日重置     |
| `cycleLevel` | 1～5     | 当前周期难度等级，每日首次进入重置为 1                    |
| `cleared`    | GameId[] | 当前周期已成功通关的玩法 id（去重），集齐 14 种即完成一轮 |

**状态流转**：

1. **每日重置**：每次读取状态时若 `date !== 今天`，写回 `{ date: today, cycleLevel: 1, cleared: [] }`，从最简单层级 L1 重新开始。
2. **下一局决策** `nextChallenge()`：候选 = 14 种玩法中不在 `cleared` 内的项；若候选为空，说明本轮已集齐，`cycleLevel = min(cycleLevel + 1, 5)`、清空 `cleared` 并持久化（升轮），候选重置为全部 14 种；再从候选随机选 `gameId`，难度取当前 `cycleLevel`。
3. **通关登记** `markCleared(gameId)`：仅在 `GameResult.success === true` 时由游戏页调用，去重加入 `cleared` 并持久化；失败不调用、不推进。
4. **难度上限**：`cycleLevel` 达到 5 后继续通关不再提升。

**接入点**：首页 `startTraining()` 取首局挑战；`GamePageUI` 在 `finish()` 成功分支登记通关、在结算对话框与 `restart()` 中取下一局挑战。debug 手动选局（`trackProgress: false`）绕过该状态机，保持原随机行为，不污染正式进度。损坏的存储值（非法 `cycleLevel`、非法 / 重复 `cleared` 项、缺失 `date`）在读取时自动规范化，不会崩溃。

## 玩法规格与难度递进

各玩法按 `GameConfig.difficulty` 读取本地难度参数。G09、G12、G13、G14 的参数、状态和验证集中维护在 `DONGDONG-NAOJIN-GAMEPLAY-DESIGN.md`；G13 的答题总时长由难度决定，L1～L5 依次为 120、110、100、90、70 秒，G14 的通关倒计时依次为 70、60、50、40、30 秒。

| 编号 | 玩法       | L1 → L5 参数                                                                                           | 交互要点                                                       |
| ---- | ---------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| G01  | 记忆翻牌   | 2×2/40s → 2×3/45s → 3×4/60s → 4×4/75s → 4×5/90s                                                        | 翻牌配对，全部配对完成即胜利                                   |
| G02  | 序列回溯   | 正序3/1.0s → 正序4/0.9s → 正序5/0.8s → 正序6/0.7s → 正序8/0.6s                                         | 进入页面停顿 2 秒后自动演示点亮顺序，再按相同顺序复现          |
| G03  | 舒尔特方格 | 3×3/30s → 3×3/25s → 4×4/45s → 4×4/40s → 5×5/65s                                                        | 按数字顺序点击，错点加 1 秒不判负                              |
| G04  | 色彩干扰   | 2色/4题/8s → 3色/5题/7s → 混合4色/6题/6s → 5色/7题/5s → 5色/8题/4s                                     | 按文字颜色而非文字含义选择                                     |
| G05  | 极限反应   | <1200 → <1000 → <850 → <750 → <600ms，3 轮取平均，L5 加假动作                                          | 黄灯亮后点击                                                   |
| G06  | 数字推理   | 等差(2～9) → 二级等差/等比 → 平方列/隔项 → 前两项和/倍加递推 → 大数等差/等比；倒计时 35/30/25/20/10 秒 | 选择数列下一项，提交后倒计时停止，最后 10 秒警示               |
| G07  | 心算闪电   | 20 内加减 5 题 → 6 题 → 100 内两位数 7 题 → 表内乘除 8 题 → 两步混合 9 题；倒计时 120/110/100/90/70 秒 | 选择正确答案，除法整除，答错扣 2 秒，最后 10 秒警示            |
| G08  | 色觉辨识   | 3题/12s → 4题/11s → 5题/10s → 6题/9s → 8题/8s                                                          | 在同一局轮换的近色图版中找出数字，非诊断                       |
| G09  | 词语速记   | 见玩法模块设计                                                                                         | 记住飞过的动物头像，再选出对应名称                             |
| G10  | 迷宫寻路   | 5×5/35s → 6×6/35s → 8×8/45s → 9×9/50s → 10×10/55s                                                      | 单指滑动到终点                                                 |
| G11  | 找不同     | 3处/29s → 3处/21s → 4处/15s → 5处/9s → 5处/5s                                                          | 点击两图差异处，实际差异数受每题素材约束，规格见本页找不同素材 |
| G12  | 方向反转   | 见玩法模块设计                                                                                         | 根据旋转指令选出箭头方向，答错或超时本局失败                   |
| G13  | 七秒回忆   | 3 秒倒计时 + 3 秒看图；5 题共用答题总时长 120/110/100/90/70 秒                                         | 图片隐藏后完成五道四选一观察题，答错继续、总时长耗尽结束       |
| G14  | 打宠物     | 倒计时 70/60/50/40/30s；九宫格生成间隔 1100→700ms、停留 2000→1200ms、同时 2→4 只、可拍占比 75%→55%     | 只拍温顺的小动物，累计 10 次过关；拍到会咬人的动物扣 5 秒      |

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

| 对话框   | 内容                             | 关闭方式                                                                                           | Banner   |
| -------- | -------------------------------- | -------------------------------------------------------------------------------------------------- | -------- |
| 首页设置 | 字号、音效、音乐                 | 仅「关闭」按钮，蒙层不可点                                                                         | 下方固定 |
| 游戏设置 | 同首页设置，底部增加「返回首页」 | 「关闭」或「返回首页」；返回首页直接跳转、不需二次确认，本局不结算但保留本轮累计分，打开时游戏暂停 | 下方固定 |
| 排行榜   | 好友周榜                         | 仅「关闭」按钮，蒙层不可点                                                                         | 下方固定 |
| 胜利结算 | 得分与鼓励                       | 无关闭按钮，蒙层不可点，底部「首页／继续挑战／分享」                                               | 下方固定 |
| 失败结算 | 「还得多练」与得分               | 同胜利，无独立关闭                                                                                 | 下方固定 |

## 广告与分享

仅微信原生 Banner 横幅广告，无内购、无充值、无会员。首页与训练过程零广告；Banner 固定挂载于上表五类对话框下方，不随内容滚动。

分享优先使用本地内置图片与文案，后台分享配置可用时覆盖默认卡片；分享文案不得出现难度与倍率信息。分享入口：首页分享按钮与结算对话框「分享」。

## 启动页时序与生命周期

`LoadingClock` 以单调毫秒时钟计算展示进度，1000ms 到期回调只触发一次首页切换，帧更新仅负责刷新进度。首页先在启动页下层构建，启动页通过 `UIOpacity` 在 0.24 秒内淡出，过渡期间阻止输入。`LoadingUI.onDestroy()` 清除到期回调、停止时钟和 tween，销毁 `loading-root` 并清空引用，避免残留回调与节点。

## 弱后台降级

`CloudManager.call<T>(fn)` 以 3 秒超时（`Promise.race`）加 try/catch 兜底，失败返回 `null`；`warmupInBackground()` 在启动后静默预热，启动页不等待任何网络请求。

| 能力         | 可用时             | 不可用时               |
| ------------ | ------------------ | ---------------------- |
| 云开发       | 后台预热与积分上报 | 静默跳过，本地累计     |
| 开放数据域   | 好友周榜           | 排行榜展示本地成绩提示 |
| 分享配置     | 覆盖默认卡片       | 使用内置图与文案       |
| 色觉图片下发 | 更新 G08 图片库    | 使用本地 10 张必需图   |

弱网与后台不可用不弹错误、不阻塞启动与核心玩法。

## 好友排行榜计分与同步

排行榜分数上报与展示分两条链路：周榜合并写入、好友列表读取和开放数据域自身行绘制在微信开放数据域执行，主域用 `SubContextView` 显示共享画布；仅本地降级路径由主域维护并展示自身分数。

| 榜单   | 触发时机                                 | 计算与提交                                                                                                                     | 重置 / 清理                         |
| :----- | :--------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- | :---------------------------------- |
| 周排行 | 胜利结算、冷启动或回到前台               | 主域发送本机累计贡献 → 开放数据域串行读取 `mgrank`、叠加未入账差额并写回                                                       | 微信后台按北京时间每周一 00:00 清零 |
| 历史榜 | 冷启动或从后台回到前台（重新打开小游戏） | 落库批次 → `wx.cloud.callFunction("dongdong-rank", { delta, batchId })` → 事务累加并登记批次 → 将服务端总分写回 `mgrank_total` | 确认云端总分后扣减已确认批次        |

- **周榜单局分数**：取 `ScoreManager.compute()` 的胜利结算分；失败得 0 分，不提交。
- **周榜去重**：本机每周保存一个来源 ID；KV 中保存各来源已计入的贡献。旧周缓存无来源 ID 时，以旧本机分与同周远端分的较大值为基线，再叠加新贡献。微信 KV 无条件写入机制，串行队列覆盖单个开放数据域运行实例。
- **跨周判定**：比较 KV 的 `update_time` 与当前北京时间自然周标识；不属于本周即视为 0，避免上周分数被继续累加。
- **历史榜防丢分**：本地用一个快照保存已确认总分、待上传累计、当前批次和待发布总分。批次回执与累计总分在 `dongdongRankTotal` 同一事务内写入。确认时同步保留上传期间新增的得分，KV 发布失败时保留待发布状态，下次通过云函数 `{ action: "read-total" }` 读取当前总分后补发。
- **显示**：周榜/历史榜的好友列表、分隔线和自身固定行由 `open-data/index.js` 绘制在同一张共享画布中，主域通过 `SubContextView` 嵌入对话框；结算预览的前三名和自身行也合并到一个 `SubContextView`。非微信环境、开放数据域不可用或隐私授权被拒绝时，列表区展示降级提示，主域按本地周分/累计分绘制自身行。
- **自身名次**：好友名次只能由开放数据域算出，按排序后的完整列表定位自己的条目得到实际名次。已上榜时固定行复用该条目的昵称、头像和分数；未上榜时由开放数据域通过 `wx.getUserCloudStorage` 读取 `mgrank` / `mgrank_total` 中的本机分数，并用 `wx.getUserInfo({ openIdList: ["selfOpenId"] })` 获取昵称和头像，名次显示「—」。主域不读取托管 KV 获取自身名次，自身行不依赖额外名次回写记录。
- **自身识别兜底**：`isSelfUser` 在部分基础库的返回体里不存在。开放数据域按 `isSelfUser` → `wx.getUserInfo({ openIdList: ["selfOpenId"] })` 的 openId 与好友 `openid` 比对 → 头像与昵称唯一匹配的顺序识别自己；仍识别不到时按未上榜处理，显示自己的资料与本机分数，名次为「—」。
- **历史榜开榜前补传**：历史累计先由主域云函数上传再写 `mgrank_total`，只在冷启动与回到前台触发。打开历史榜时主域先补传本地待上传累计（最多等待 2 秒），再向开放数据域发送 `show-history`，避免榜上自己的分数滞后或整条缺失、与底部自身行分数不一致。
- **共享画布互斥**：微信只有一张共享画布。排行榜画布覆盖列表、分隔线和自身固定行，结算预览画布覆盖前三名和自身行。从结算页打开好友排行榜前，主域先销毁结算页预览的 `SubContextView`；排行榜关闭且结算页仍在时重建预览并重新发送 `show-preview`。两个视图不得同时存在，否则画布尺寸与开放数据域 `mode` 会互相覆盖。
- **好友读取串行化**：`wx.getFriendCloudStorage` 同时只允许一个调用在飞，否则后到的调用直接回到 `fail`。结算弹窗的 `show-preview` 与对话框的 `show-week` / `show-history` 可能先后到达，开放数据域用 `rankingQueue` 串行执行，只保留最新 `requestId` 的结果；被取代的请求返回后直接丢弃，不再触发并发读取。
- **失败重试**：好友读取失败时保留“正在加载”并按 350ms 间隔重试 2 次，仍失败才绘制“加载失败，请重新打开”。写入完成不再额外触发好友读取，避免与打开榜单的请求叠加；等待本机写分超过 1500ms 时直接按已存数据读榜，避免弱网下停在加载态。
- **隐私授权**：`getFriendCloudStorage`、`getUserCloudStorage`、`setUserCloudStorage` 属于“微信朋友关系”隐私接口。主域在首页 `onLoad` 注册 `wx.onNeedPrivacyAuthorization` 并预授权一次，打开好友榜和绘制结算预览前再用 `wx.requirePrivacyAuthorize` 兜底申请；用户同意后平台才放行开放数据域接口，否则以 `errno` 1026 直接拒绝，榜单与写分都会静默失败。自定义弹窗由 `PrivacyDialog` 实现，展示时回传 `resolve({ event: "exposureAuthorization" })`，用户同意或拒绝后分别回传 `agree` / `disagree`（小游戏无需 `buttonId`），指引链接使用 `wx.openPrivacyContract`。同一运行实例内复用成功结果，并发调用共用同一次请求；授权成功后不再用 `getPrivacySetting` 二次拦截，避免设置状态延迟把已授权用户误判为未授权。用户拒绝时列表区提示“好友榜需要同意隐私保护指引后才能查看”并给出“去授权”按钮，不阻塞训练与结算。开放数据域遇到 `errno` 104、112、1000、1025、1026 或 `errMsg` 含 `privacy` 的失败直接按不可用绘制授权提示（含错误码），不进入重试。
- **弱后台**：云环境 ID 通过构建注入 `GameGlobal.dongdongNaiojinCloudEnv`；未配置或上传失败时仅保留本地队列，不影响游戏流程。

**上线配置**：

1. 微信云开发创建环境，部署 `cloud-functions/dongdong-rank`，并新建集合 `dongdongRankTotal`。
2. 构建后运行 `npm run pack:wechat` 时设置 `DONGDONG_NAOJIN_WECHAT_CLOUD_ENV=<云环境 ID>`：脚本会把 `open-data/` 复制进产物、写入 `game.json.openDataContext`，并把环境 ID 注入 `game.js`。
3. 未设置云环境时小程序仍可正常运行：周榜提交不受影响，历史榜仅保留本地待上传队列。
4. MP 后台“设置-服务内容声明-用户隐私保护指引”需声明“微信朋友关系”并审核发布；未声明时好友榜相关接口一律失败，客户端按不可用降级。

## 本地存储

`StorageManager` 统一维护以下键，全部本机保存：

| 键       | 内容                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| 设置     | 字号档位、音效音量、音乐音量                                                                                      |
| 累计分   | 历史训练累计得分                                                                                                  |
| 每日进度 | 当日周期难度等级与已通关玩法集合（`DailyProgressManager`，键 `dongdong-naojin/daily-progress`），每日首次进入重置 |
| 周榜缓存 | 当前自然周标识与本周累计分（键 `dongdong-naojin/week-score`），跨周读取时自动归零                                 |
| 历史累计 | 历史总积分（键 `dongdong-naojin/total-score`），含尚未上传部分                                                    |
| 待上传   | 尚未同步到云函数的历史积分增量（键 `dongdong-naojin/rank-pending`），上传成功后扣减                               |
| 图片缓存 | G08 下发色觉图片（`ImageCacheManager`）                                                                           |

## 素材与分包

运行时素材进入小游戏工程时统一使用小写 kebab-case 文件名，图片使用 PNG 或 SVG。

### 找不同（G11）素材

找不同素材按 4 批交付。导入脚本从 `docs/99-newgame/assets/` 读取原始素材，当前仓库含导入后的资源。原始素材每批一个目录（`find-difference`、`find-difference-2`、`find-difference-3`、`find-difference-4`），各含 `manifest.json`、`pairs/` 成对底图、`diff/` 差异图与一张 `contact_sheet.png` 总览图。

导入工程后按题源拆成两个 Asset Bundle：`assets/fd-pack-a/`（p、q 两批）与 `assets/fd-pack-b/`（r、s 两批），每题记录所属 `bundle`，图片路径相对 Bundle 根目录。运行时用 `assetManager.loadBundle` 按需下载；微信小游戏构建后执行 `npm run pack:wechat`，`fd-pack-a`、`fd-pack-b` 与七秒回忆的 `qimiao-pack` 会被移入 `subpackages/` 并注册为微信分包，避免主包超过 4 MB。

| 批次    | 关卡 ID  | 已确认场景                                                           |
| ------- | -------- | -------------------------------------------------------------------- |
| batch 1 | p01～p10 | 客厅、公园、菜市场、厨房、阳台、公交车站、棋牌室、书房、花房、早餐店 |
| batch 2 | q01～q10 | 中药铺、理发店、广场舞角等                                           |
| batch 3 | r01～r10 | 场景名称以 `manifest.json` 的 `pairs[].name` 为准                    |
| batch 4 | s01～s10 | 场景名称以 `manifest.json` 的 `pairs[].name` 为准                    |

统一规格：画布 1324×856，游戏区 `gameW` 662 / `gameH` 428，`scale` 2（逻辑坐标 ×2 为像素坐标）。每对图提供 `a.png` 与 `b.png`，每对固定 3 处差异，差异类型为 `color`（颜色变化）、`add`（新增元素）、`remove`（移除元素）、`move`（位置移动）四种。

每个差异在 manifest 中记录：`file` 差异图路径、`kind` 差异类型、`label` 中文提示、`box` 逻辑框、`boxPx` 像素框、`center` 判定中心与 `hitRadius` 命中半径。客户端命中判定以 `center` 加 `hitRadius` 为准，不做像素级比对。

当前两个 Bundle 共包含 40 对底图和 120 张差异图，题库从 40 对中抽取。产品需求列出的首发目标为 20 组，当前构建与分包脚本按 Bundle 打包，尚未实现按首发清单筛题。

### 效果图

保留的界面示意图位于 `docs/60-human/dongdong-naojin/mockups/`，每张含 PNG 与同名 HTML 源。04 排行榜和 07 胜利对话框保留修正版。G09 以动物头像的模块设计和运行界面为准。G12 沿用游戏页通用框架，箭头由代码绘制。

### 图片资源清单

V1.0 需要制作的图片资源：

| 类别          | 数量                   | 说明                                                                                                                                                                                                                     |
| ------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Logo          | 1                      | 首页主标识                                                                                                                                                                                                               |
| 首页背景      | 1～2                   | 米白底、柔和圆形色块                                                                                                                                                                                                     |
| 游戏背景      | 3～5                   | 各类玩法通用                                                                                                                                                                                                             |
| 按钮          | 10～15                 | 大尺寸圆角按钮                                                                                                                                                                                                           |
| 吉祥物        | 5～8                   | 引导与鼓励形象                                                                                                                                                                                                           |
| 动物头像图集  | 1 张精灵图 / 20 种头像 | G01 卡面、G09 记忆动画与 G14 九宫格；使用 Cocos `assets/resources/memory-flip/animal-portraits.png`（512×640），按 5 行 4 列的 128×128 等比单元裁切、等比显示；G01 单局按难度使用 2～10 对，G09 单局使用 3～5 个目标头像 |
| 色觉图片      | 10                     | G08 本地必需                                                                                                                                                                                                             |
| 找不同        | 40 对已入库            | 首发目标 20 组，当前构建包含两个完整 Bundle                                                                                                                                                                              |
| 七秒回忆图片  | 2                      | `assets/qimiao-pack/` Asset Bundle，构建后由 `pack:wechat` 转微信分包                                                                                                                                                    |
| 玩法图标      | 14                     | 每款玩法一枚；G12 方向反转无专属图片，箭头由代码绘制；G14 打宠物直接复用动物头像图集                                                                                                                                     |
| 胜利/失败插画 | 4～6                   | 结算对话框                                                                                                                                                                                                               |
| 8+ 图标       | 1                      | 微信平台要求                                                                                                                                                                                                             |
| 分享默认图    | 1                      | 后台配置不可用时的兜底卡片                                                                                                                                                                                               |

音效与背景音乐柔和可独立调节，随工程资源目录本地化交付。

### 音频素材

| 素材     | 路径                                                         | 用途                             |
| -------- | ------------------------------------------------------------ | -------------------------------- |
| 背景音乐 | `assets/music/shared/background-music.mp3`（`music` bundle） | 训练流程循环播放                 |
| 胜利音效 | `assets/resources/shared/audio/victory.wav`                  | 结算成功一次性播放，结束自动销毁 |
| 失败音效 | `assets/resources/shared/audio/failure.wav`                  | 结算失败一次性播放，结束自动销毁 |

两段结算音效为本地合成的柔和提示音，可后续替换为同路径的正式音频文件，无需改代码。

## 性能与包体

设计目标为主包 ≤ 2.5 MB、总分包 ≤ 20 MB、首页加载 ≤ 3 秒和运行 60 FPS。构建脚本按其独立的包体上限执行检查，实际包体和性能以构建与端侧验收为准。

## 验证边界

- `test/` 下 `node --test` 覆盖：`DifficultyManager` 等概率与倍率边界、`ScoreManager` 计分边界、各玩法纯逻辑（题目生成与判定）、`StorageManager` 读写与降级。
- 门禁命令 `npm run check`（typecheck + lint + test）通过是证据，不是行为正确的证明。
- 适老化字号、触控热区与真机分享行为由微信开发者工具与真机验收，模拟器与构建通过不代表这些事项已完成。
