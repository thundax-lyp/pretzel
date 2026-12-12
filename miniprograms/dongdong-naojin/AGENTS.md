# 每日动动脑

- Cocos Creator 3.8.8 和 TypeScript，目标为微信小游戏。设计依据见 [每日动动脑游戏设计](../../docs/30-designs/DONGDONG-NAOJIN-DESIGN.md)。
- 游戏逻辑和内容支持离线；改动启动或玩法时验证断网路径。微信分包脚本位于 `scripts/pack-wechat-subpackages.mjs`。
- 在本工程运行 `npm run check`。涉及界面交互、分包加载或微信接口时，在微信开发者工具或真机验证对应行为。

## 修改入口

- 启动场景为 `assets/scenes/start.scene`。从 `assets/scripts/game/` 追踪玩法切换和流程，单项玩法在 `mini-games/`，题库和数据在 `data/`，共用逻辑在 `core/`。页面呈现和平台接入分别在 `ui/` 与 `platform/`。
- 修改单项玩法时，从 `test/` 选取对应玩法测试，同时关注它在游戏选择、计分或每日进度中的消费路径。改平台接口时关注失败或不可用的降级。

## 构建和验收

先在根目录安装共享检查依赖，再在本工程执行 `npm ci` 与 `npm run check`。在 Creator 中构建微信小游戏，随后从本工程执行 `npm run pack:wechat`，再将 `build/wechatgame/` 导入微信开发者工具。打包会将 `fd-pack-a`、`fd-pack-b`、`qimiao-pack` 转成微信分包并检查包大小。更改找不同或七秒回忆素材、打包脚本后，在模拟器实际进入对应玩法并确认分包图片可加载。
