# 三缺一吗 · Cocos

- Cocos Creator 3.8.8 和 TypeScript。
- 在本工程运行 `npm run check`。启动与交互变更按目标平台验证。涉及消除、道具、视频奖励或归档时，按已实现契约核对事实来源、时序与幂等。

## 修改入口

- `assets/scenes/start.scene` 和 `assets/scripts/start-screen.ts` 是启动入口，`round.ts` 持有局内规则，`dialog.ts`、`settings-dialog.ts` 负责相应弹层，`home-platform.ts` 负责首页平台接入。微信开放数据域在 `open-data/`。
- 判断玩家可见玩法时查 [需求](../../docs/01-requirements/MAHJONG-MATCH-REQUIREMENTS.md)。团结引擎版有独立的运行时和导出链路，按当前目标工程的实现验收。

## 构建和验收

先在仓库根目录安装共享检查依赖，再在本工程运行 `npm ci` 与 `npm run check`。打开微信开发者工具前，从仓库根目录执行：

```sh
node scripts/with-env.mjs --env-file .env -- npm --prefix miniprograms/mahjong-match run build:wechat
```

微信构建读取 `MAHJONG_MATCH_WECHAT_GAME_APP_ID`，入口为 `build/wechatgame/`。抖音构建用 `build:douyin`，读取 `MAHJONG_MATCH_DOUYIN_GAME_APP_ID`，产物为 `build/bytedance-mini-game/`。调整启动、设置、牌桌或音频资源时，核对对应分包从平台加载，并在受影响的模拟器中走到实际页面。
