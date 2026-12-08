# 奇闻之境解谜器 · 微信

- 使用微信原生小程序结构和 TypeScript，页面入口在 `pages/index/`，棋盘模型和求解逻辑来自 [共享包](../../packages/talebound-solver/AGENTS.md)。
- 从仓库根目录运行 `npm run build:talebound -- wechat`。用微信开发者工具打开本工程目录，`project.config.json` 指向 `dist/`。涉及交互时验证受影响的微信页面行为。

## 修改和验收

- `app.ts`、`app.json` 管小程序入口和页面注册。棋盘输入、页面状态和求解结果呈现从 `pages/index/index.ts` 追踪；同目录 WXML 和 WXSS 管结构与样式。
- 项目私有 AppID 放在 Git 忽略的 `project.private.config.json`。编译前先执行微信目标构建，让页面脚本和共享模块同时进入 `dist/`。
- 涉及触摸交互时，在微信开发者工具核对选格、拖动、清除与结果返回；求解流程变更覆盖无解和超时。经授权上传开发版本时使用 [微信发布技能](../../.agents/skills/talebound-solver-wechat-release/SKILL.md)。
