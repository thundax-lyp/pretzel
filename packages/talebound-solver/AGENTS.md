# 奇闻之境解谜器 · 共享逻辑

- 维护棋盘模型、笔画处理、求解流程和求解器。浏览器 DOM 和微信 API 由各自应用适配。
- 在仓库根目录运行 `npm test`。更改共享契约时，运行 `npm run build:talebound` 并追踪 Web 和微信端的实际消费路径。解法验证应覆盖孔洞、覆盖范围和各形状的指定块数。

## 模块和验证

- `model.ts` 定义棋盘与输入模型，`board-stroke.ts` 处理棋盘笔画，`run-search.ts` 协调求解流程和结果状态，`tetromino-solver.ts` 负责求解。
- 两端运行模块由 `scripts/build-talebound-solver.mjs` 装入各端产物的 `shared/talebound-solver/`。新增共享入口时同时检查两端构建包含它，以及调用方实际导入路径。
- 测试分别在仓库根目录的 `scripts/talebound-board-stroke.test.mjs`、`scripts/talebound-flow.test.mjs` 和 `scripts/tetromino-solver.test.mjs`。单独改动时可用 `node --test` 执行对应文件。
