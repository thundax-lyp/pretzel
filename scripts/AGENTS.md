# 仓库开发与 CI 脚本

- 本目录维护仓库级工具。仅服务单一小游戏的脚本放在对应工程。跨端构建 `build-talebound-solver.mjs` 服务奇闻之境 Web、微信小程序和共享包。
- `with-env.mjs` 按字面读取 `KEY=VALUE` 并启动子进程。调用方式为 `node scripts/with-env.mjs --env-file .env -- <命令>`。配置值不得进入日志或命令参数，环境加载器不执行 Shell 展开。
- 修改结构门禁时同步检查 `check-structure.test.mjs`，从根目录执行 `npm run lint` 和 `npm test`。修改跨端打包时从根目录执行 `npm run build:talebound`，检查两端产物入口及共享模块。
- 改动 CI 分流时核对 `.github/workflows/ci.yml` 的路径匹配和分支保护登记的检查名称。`configure-branch-protection.mjs` 会修改远端设置，只有用户明确授权应用分支保护时才运行。
