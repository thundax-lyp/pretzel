# 《三缺一吗》团结引擎工程

当前构建基线为团结引擎 1.11.2（2022.3.62t19）。游戏入口为 `Assets/Scenes/MahjongTable.unity`。牌桌、结算、设置与微信平台桥接源码均在此工程中。

## 本地构建并打开微信小游戏

在 macOS 安装 Node.js 22、团结引擎及其微信小游戏构建组件，以及微信开发者工具。在仓库根目录的私有 `.env` 填写下表的配置，可参考仓库根目录的 `.env.example`。首次使用微信开发者工具时，登录并在「设置 → 安全」开启服务端口。

从仓库根目录执行：

```sh
npm --prefix miniprograms/mahjong-match-u3d run dev:wechat
```

脚本首次运行时安装并校验微信转换 SDK 0.1.35。团结引擎在 `TUANJIE_BUILD_ROOT` 下创建不区分大小写的临时工程，因此仓库可以放在区分大小写的卷上。构建会载入共享微信配置、校验导出产物，再打开 `build/wechat/minigame/`。可用 `build:wechat` 只构建，构建日志位于 `build/wechat/export.log`。

| 环境变量                           | 用途                                                                                                                             |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `MAHJONG_MATCH_WECHAT_GAME_APP_ID` | 已有的微信小游戏 AppID。                                                                                                         |
| `TUANJIE_EDITOR_PATH`              | 团结引擎可执行文件的绝对路径。常见安装路径为 `/Applications/Tuanjie/Tuanjie.app/Contents/MacOS/Tuanjie`。                        |
| `TUANJIE_BUILD_ROOT`               | 临时工程父目录的绝对路径，可填本机用户主目录。此目录所在卷须不区分大小写并有足够空间。                                           |
| `WECHAT_DEVTOOLS_CLI_PATH`         | 执行 `dev:wechat` 时使用的微信开发者工具 CLI 绝对路径。常见安装路径为 `/Applications/wechatwebdevtools.app/Contents/MacOS/cli`。 |

Cocos 目录仍可供对照和历史素材导入。日常构建仅依赖本工程中的素材和配置。

## 微信开发版本

微信发布使用团结引擎版构建产物。准备目标 AppID 对应的[上传私钥](../../keys/README.md)后，可在明确要上传开发版本时调用 `$mahjong-wechat-release`。
