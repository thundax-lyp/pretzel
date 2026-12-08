# Pretzel

Pretzel 维护微信小游戏、微信原生小程序及配套 Web 应用。仓库级开发工具使用 Node.js 22，各工程独立维护平台构建流程。

| 工程                                                             | 开发环境                                               |
| ---------------------------------------------------------------- | ------------------------------------------------------ |
| [FLIP ZOO](miniprograms/flip-zoo/README.md)                      | Cocos Creator 3.8.8，微信小游戏、抖音小游戏及 Web 试玩 |
| [三缺一吗 · Cocos](miniprograms/mahjong-match/README.md)         | Cocos Creator 3.8.8，微信和抖音小游戏                  |
| [三缺一吗 · 团结引擎](miniprograms/mahjong-match-u3d/README.md)  | 团结引擎 1.11.2，微信小游戏                            |
| [每日动动脑](miniprograms/dongdong-naojin/README.md)             | Cocos Creator 3.8.8，微信小游戏                        |
| [奇闻之境解谜器 · 微信](miniprograms/talebound-solver/README.md) | 微信原生小程序                                         |
| [奇闻之境解谜器 · Web](apps/talebound-solver/README.md)          | 浏览器应用                                             |

从根目录执行 `npm ci` 安装仓库工具，然后按目标工程说明开始。涉及小游戏 AppID 或本机安装路径时，参考 [配置样例](.env.example) 填写私有配置。

- [开发工具](scripts/README.md)
- [工程文档索引](docs/INDEX.md)
- [微信上传密钥准备](keys/README.md)
