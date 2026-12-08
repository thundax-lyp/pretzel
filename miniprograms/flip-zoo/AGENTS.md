# FLIP ZOO

- Cocos Creator 3.8.8 和 TypeScript。
- FLIP ZOO 微信构建和云开发查询使用仓库根目录私有 `.env` 中的 `FLIP_ZOO_WECHAT_GAME_APP_ID`，核对时只输出脱敏后缀。
- 每次启动微信开发者工具打开 FLIP ZOO 时，使用正式 AppID 构建 `build/wechatgame`，确保构建已从私有 `.env` 加载 `FLIP_ZOO_WECHAT_CLOUD_ENV`。已有产物缺少该配置或与当前配置不一致时，先重新构建，再打开 IDE，使小游戏启动时自动初始化云开发。
- 修改消除、道具、视频奖励或归档时，沿实际实现校验状态事实、执行时序和幂等。按变更范围核对客户端与云端结果。
- 在本工程运行 `npm run check`。涉及启动、交互或云开发时，用微信开发者工具或真机补充对应验证。

## 修改入口

- `assets/scenes/start.scene` 是启动场景。`assets/scripts/gameplay/` 管牌局和消除，`home/`、`scene/`、`ui/` 和 `settings/` 管客户端流程与呈现。
- 平台和服务接入查 `assets/scripts/services/`。好友开放数据域在 `open-data/`，分享、排行和碎片等云端实现从 `cloud-functions/` 追踪。
- 动到第二关牌局时，沿游戏实际消费的牌局来源追查，使用 [第二关牌库与难度设计](../../docs/30-designs/FLIP-ZOO-LAYOUT-GUIDE.md) 确定验证范围。

## 构建和验收

从仓库根目录执行微信调试构建：

```sh
node scripts/with-env.mjs --env-file .env -- npm --prefix miniprograms/flip-zoo run build:wechat
```

Web 试玩在本工程执行 `npm run build:web` 和 `npm run preview`。微信分包调整查 [分包说明](WECHAT-SUBPACKAGES.md)，并核对首屏、分包加载和构建产物中的复活检查。牌局或难度改动用本工程的 `npm run simulate:win-rate` 取离线证据。涉及微信排行、分享、云开发或广告的行为补对应的微信运行验证。
