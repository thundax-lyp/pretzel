# 奇闻之境解谜器 · Web

在浏览器中编辑棋盘并查找可行的拼块解法。从仓库根目录使用 Node.js 22 构建：

```sh
npm ci
npm run build:talebound -- web
```

用本地静态 HTTP 服务提供本工程的 `dist/`，在浏览器打开服务首页。发布时使用整个 `dist/`，其中包含页面、样式和共享求解模块。

[微信小程序版](../../miniprograms/talebound-solver/README.md)
