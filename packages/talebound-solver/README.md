# 奇闻之境解谜器 · 共享求解模块

棋盘编辑、搜索流程和拼块求解算法由 Web 与微信小程序共用。构建各端时，仓库构建脚本会将共享模块一起编译到该端的产物目录。

从仓库根目录执行 `npm test` 验证棋盘和求解行为。执行 `npm run build:talebound` 可同时构建两端。

[Web 使用说明](../../apps/talebound-solver/README.md) · [微信使用说明](../../miniprograms/talebound-solver/README.md)
