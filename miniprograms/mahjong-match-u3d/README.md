# 《三缺一吗》团结引擎工程

当前构建基线为团结引擎 1.11.2（2022.3.62t19）。游戏入口为 `Assets/Scenes/MahjongTable.unity`。牌桌、结算、设置与微信平台桥接源码均在此工程中。

## 本地构建微信小游戏

- 安装团结引擎和微信小游戏构建组件。
- 首次构建前运行 `npm --prefix miniprograms/mahjong-match-u3d run setup:wechat`，安装固定版本的微信转换 SDK 0.1.35。
- 在仓库根目录的私有 `.env` 设置已有的 `MAHJONG_MATCH_WECHAT_GAME_APP_ID`。
- 默认使用本机团结引擎路径。可用 `TUANJIE_EDITOR_PATH` 指定其他安装位置。

```sh
npm --prefix miniprograms/mahjong-match-u3d run build:wechat
```

用微信开发者工具打开 `build/wechat/minigame/`。构建使用 `wechat/` 中的共享微信配置，保留 SDK 生成的插件和分包。AppID 由构建时注入。

Cocos 目录仍可供对照和历史素材导入。日常构建仅依赖本工程中的素材和配置。
