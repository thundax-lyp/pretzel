# 三缺一吗

独立的 Cocos Creator 3.8.8 前端工程。启动场景为 `assets/scenes/start.scene`。玩法见 [三缺一吗需求](../../docs/01-requirements/MAHJONG-MATCH-REQUIREMENTS.md)。

使用 Node.js 22 安装依赖并执行检查。

先在仓库根目录运行 `npm ci` 安装共享 ESLint，再在本工程目录执行。

```sh
npm ci
npm run check
```

在 Cocos Creator 3.8.8 中导入本目录，打开 `start.scene` 后预览。微信小游戏构建选择「微信小游戏」平台，设置竖屏与本游戏的 AppID，再将生成的 `build/wechatgame` 目录导入微信开发者工具。

本地微信调试构建从仓库根目录运行，先在私有 `.env` 中配置
`MAHJONG_MATCH_WECHAT_GAME_APP_ID`：

```sh
node scripts/with-env.mjs --env-file .env -- npm --prefix miniprograms/mahjong-match run build:wechat
```

命令输出到 `miniprograms/mahjong-match/build/wechatgame`，并接入定制微信首屏。

微信构建将首页、设置、牌桌和音频分别打入 `home`、`settings`、`table` 和 `audio` 分包。主包包含启动场景、加载页脚本、背景和适龄提示图。构建检查主包、各分包和整包大小。发布时在构建命令末尾加 `-- --release`。

## 发布技能

- 微信开发版本使用 [`$mahjong-wechat-release`](../../.agents/skills/mahjong-wechat-release/SKILL.md)。
- 抖音测试版本使用 [`$mahjong-douyin-release`](../../.agents/skills/mahjong-douyin-release/SKILL.md)。本地构建使用私有 `.env` 的 `MAHJONG_MATCH_DOUYIN_GAME_APP_ID`。

```sh
node scripts/with-env.mjs --env-file .env -- npm --prefix miniprograms/mahjong-match run build:douyin -- --release
```

抖音产物位于 `build/bytedance-mini-game`。微信首屏、开放数据域和微信专用能力仅在微信端使用。
