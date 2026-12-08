# 奇闻之境解谜器 · 微信小程序

从仓库根目录使用 Node.js 22 构建：

```sh
npm ci
npm run build:talebound -- wechat
```

在微信开发者工具里导入本工程目录。项目配置会从 `dist/` 读取本次构建。使用自己的小程序 AppID 时，可通过开发者工具保存本地项目配置。需要发布开发版本时，先准备与目标小程序匹配的上传私钥，见 [密钥说明](../../keys/README.md)。

[Web 版](../../apps/talebound-solver/README.md)
