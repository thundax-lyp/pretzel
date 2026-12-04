---
name: talebound-solver-wechat-release
description: 构建、预检和上传奇闻之境解谜器（Talebound Solver）的微信原生小程序开发版本，并核验本次上传回执。用于该项目的微信代码上传。
---

# 奇闻之境解谜器微信发布

默认交付是将指定版本上传到目标 AppID 的开发版本。上传需要用户授权。设置体验版、提审和上线分别按用户要求执行，并单独核验。

## 构建与预检

从 Pretzel 根目录操作，使用 Node.js 22。目标 AppID 取自 Git 忽略的 `miniprograms/talebound-solver/project.private.config.json` 的 `appid` 字段，核对时只显示末四位。上传私钥使用 `keys/talebound-solver-wechat-upload.key`，按项目对应 AppID 放置。首次运行或依赖缺失时，安装 Skill 的锁定依赖。

```sh
npm ci --prefix .agents/skills/talebound-solver-wechat-release --ignore-scripts --cache "$HOME/.cache/pretzel-npm"
npm run build:talebound -- wechat
node .agents/skills/talebound-solver-wechat-release/scripts/upload.mjs --check
```

小程序项目目录为 `miniprograms/talebound-solver/`。`miniprogram-ci` 使用 `miniProgram`，通过项目配置中的 `miniprogramRoot: "dist/"` 打包本次微信构建产物。本地预检核对目标配置、构建入口、共享运行模块及私钥可解析性。AppID 与私钥的远端授权和 IP 权限以远端结果为准。

## 上传与核验

1. 优先使用用户提供的版本。未提供时，从该 AppID 最近一次成功上传的开发版本递增补丁号。无法核实版本基线时，取得本次目标版本再上传。
2. 若已有回执处于 `started` 或 `unresolved`，按 AppID、机器人 1、候选版本和时间核对微信后台开发版本。等结果明确后再决定是否重试。
3. 根据实际改动填写摘要，使用现有仓库外目录中的新回执路径，运行上传命令。

    ```sh
    node .agents/skills/talebound-solver-wechat-release/scripts/upload.mjs --version X.Y.Z --desc '<变更摘要>' --receipt '<仓库外回执绝对路径>'
    ```

4. 确认 `ci.upload` 成功且回执 `status` 为 `success`，报告版本、回执路径及微信返回的包大小。中断或异常时保留回执，并先核对后台记录再重试。
