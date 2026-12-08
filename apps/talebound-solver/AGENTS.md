# 奇闻之境解谜器 · Web

- Web 入口为 `main.ts`，棋盘模型和求解逻辑来自 [共享包](../../packages/talebound-solver/AGENTS.md)。
- 从仓库根目录运行 `npm run build:talebound -- web`，产物位于本工程 `dist/`。涉及交互时在浏览器验证编辑棋盘、提交求解与结果呈现的受影响路径。

## 修改和验收

- `index.html` 管页面结构，`style.css` 管布局呈现，`main.ts` 管浏览器事件、棋盘编辑和求解结果显示。共享求解入口通过构建放入 `dist/shared/talebound-solver/`。
- 构建后以本地 HTTP 服务打开 `dist/`。更改棋盘编辑时，核对拖动选格、清除和边界；更改求解流程时，核对无解、超时和结果返回。涉及共享模块时，再检查微信端对应入口。
