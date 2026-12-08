# 三缺一吗 · 团结引擎

- 构建基线为团结引擎 1.11.2（2022.3.62t19），使用 C# 和微信转换 SDK。
- 团结引擎只允许通过 CLI 使用，构建和导出使用批处理模式。禁止启动团结 IDE（图形编辑器）。
- 从仓库根目录运行 `npm --prefix miniprograms/mahjong-match-u3d run dev:wechat` 构建并打开微信开发者工具。涉及启动或交互时，按变更范围核对模拟器或真机画面。
- 涉及排行或分享时，运行 `node --test miniprograms/mahjong-match-u3d/tools/wechat-rank.test.mjs`，并按变更范围验证微信运行时行为。

- 界面上的固定标题、按钮文字和提示优先使用图片字或字图集。计数优先复用数字字图。玩家昵称等无法预制的动态内容可运行时绘制。

## 修改入口

- `Assets/Scenes/MahjongTable.unity` 是游戏入口。`Assets/MahjongTable.cs`、`MahjongRound.cs`、`MahjongChallenge.cs` 分别是牌桌、牌局与挑战的主要实现；首页、经典模式、结算和设置由各自的 `*View.cs` 维护。
- `Assets/MahjongPlatform.cs` 和 `Assets/Plugins/` 是平台边界。`Assets/Editor/MahjongWeChatExport.cs` 驱动微信导出，`Assets/Editor/WeChat/` 存放开放数据和加载素材。改导出设置从 `wechat/` 的共享配置和 `tools/build-wechat.mjs` 入手。

## 本地环境和验收

根目录私有 `.env` 需要 `MAHJONG_MATCH_WECHAT_GAME_APP_ID`、`TUANJIE_EDITOR_PATH`、`TUANJIE_BUILD_ROOT`；执行 `dev:wechat` 时还需要 `WECHAT_DEVTOOLS_CLI_PATH`。临时工程在 `TUANJIE_BUILD_ROOT` 指定的不区分大小写的卷上创建。SDK 安装与版本校验由构建调用。

用 `build:wechat` 只构建，成功的微信产物位于 `build/wechat/minigame/`，导出日志位于 `build/wechat/export.log`。导出脚本核对 AppID 一致性、竖屏、小游戏类型和本地数据分包。改加载、首屏或画布交互时，从导出产物进入模拟器，观察首屏及进入教学或牌桌的状态变化。开放数据域改动还应走到对应排行榜界面。
