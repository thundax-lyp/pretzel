# 每日动动脑

面向微信小游戏的益智合集。用 Cocos Creator 3.8.8 导入本目录，打开 `assets/scenes/start.scene` 试玩。

先从仓库根目录执行 `npm ci`，再在本目录运行：

```sh
npm ci
npm run check
```

要在微信开发者工具试玩，先在 Creator 中构建微信小游戏平台，使用对应项目 AppID，再在本目录执行 `npm run pack:wechat`。脚本将找不同资源转为微信分包。完成后导入 `build/wechatgame/`，可进入「找不同」确认分包素材加载。

[玩法需求](../../docs/01-requirements/DONGDONG-NAOJIN-REQUIREMENTS.md)
