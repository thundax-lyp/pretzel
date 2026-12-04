---
name: flip-zoo-douyin-release
description: 构建 FLIP ZOO（翻翻动物园）的正式抖音 AppID 产物，通过本机 douyinide 上传测试版本并核验回执。用于 FLIP ZOO 抖音测试版发布。
---

# FLIP ZOO 抖音测试版发布

本技能默认交付抖音测试版本。获得用户上传授权后，执行构建、CLI 上传和结果核验。提审、灰度及正式上线需用户明确指定。项目使用根目录私有 `.env` 的 `FLIP_ZOO_DOUYIN_GAME_APP_ID`，版本基线取自目标抖音应用和测试通道。

## 确定版本和通道

- 使用用户指定的版本和通道。未指定通道时使用抖音默认测试通道，上传会覆盖该通道当前测试包。上传前核对目标应用和通道，保留其他通道的测试包。
- 版本使用 `X.Y.Z`。未指定版本时，从抖音后台目标通道最近一次成功上传的版本递增补丁号。查不到基线时，向用户取得基线或目标版本。说明填写本次实际变更。
- 同一目标通道若有未决上传，先在后台核对候选版本和时间。只有明确上一次未成功时才重试。

## 构建和预检

使用 Node.js 22 和 Cocos Creator 3.8.8，从仓库根目录运行。先核对私有 `.env` 已设置正式抖音 AppID，排除空值和 `testappId`。日志只显示脱敏后缀。

```bash
node scripts/with-env.mjs --env-file .env -- npm --prefix miniprograms/flip-zoo run build:douyin
```

用本次生成的 `miniprograms/flip-zoo/build/bytedance-mini-game`。上传前核对 `project.config.json` 的 `appid` 与私有配置完全一致，确认存在 `game.js`、`game.json` 且方向为竖屏。校验失败时停止上传并修复构建问题。

## 上传和核验

1. 按 [抖音 IDE 环境与项目窗口](../douyin-ide/references/environment.md) 检查本机 IDE 在线状态和登录态。IDE 未运行时由 CLI 启动。只有登录过期、首次 CLI 授权或账号缺少上传权限时才需要用户处理相应步骤。
2. 按 [抖音 IDE 上传参考](../douyin-ide/references/previewer.md) 用产物目录的绝对路径上传。已导入项目可直接按路径上传，无需打开项目窗口或点击上传确认。如果 CLI 明确提示项目未导入，按环境参考通过 CLI 打开同一路径并导入为 `microgame`，然后继续上传。

    ```bash
    douyinide upload -c Codex --path "$PWD/miniprograms/flip-zoo/build/bytedance-mini-game" \
        --app-version '<版本>' --app-changelog '<实际变更摘要>'
    ```

    指定了测试通道时，按本机 `douyinide upload -h` 和 IDE 对应值传入 `--channel`。默认通道省略此参数。

3. 核对 CLI 退出状态、`ok: true` 和返回的 `link`，报告版本、测试通道和上传结果，附实际返回的链接。超时或连接中断时将结果记为未决，先核对后台同一通道的版本再决定是否重试。
