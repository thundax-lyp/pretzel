# 开发工具与检查

从项目根目录执行下列命令。工具统一使用 Node.js 22。ESLint 要求 22.13.0 或以上的 22.x 版本。不要将实际凭据写入命令参数或输出。

## 安装

```sh
npm ci
```

## 仓库检查

```sh
npm run format:check
npm run lint
npm test
```

仓库根目录统一检查源码、配置和 Markdown 格式。需要应用格式时运行 `node scripts/check-format.mjs --write`。Cocos Creator 的 `.meta` 文件使用 `json-stringify` parser，非空数组逐项换行。检查尊重 Git 忽略规则，跳过产物、备份和私有文件。

check-structure 检查自定义目录的小写 kebab-case 命名、小游戏目录与文档导航；命名不符合时 lint 失败，依赖、构建产物和工具管理目录跳过检查。根目录 `npm run lint` 执行此门禁，CI 使用同一命令。仓库和各小游戏的 `npm run lint` 共用根目录的 `eslint.config.mjs`。

## 工程检查

从[项目列表](../README.md)打开目标工程的开发说明。Cocos 工程在各自工程目录运行 `npm run check`。团结引擎的微信导出和模拟器流程见 [U3D 工程说明](../miniprograms/mahjong-match-u3d/README.md)。

## 私有环境加载

```sh
node scripts/with-env.mjs --env-file .env -- <命令>
```

环境加载器按字面读取 KEY=VALUE，不执行 Shell 展开。

## PR 检查触发范围

CI 比较 PR 与目标分支的共同祖先，按改动目录选择 Cocos 工程、奇闻之境解谜器各端及其共享包的检查。涉及多个应用时，各应用任务并行执行。修改工作流或根目录共享的格式与 lint 配置时，运行所有应用检查。仓库级工具检查每个 PR 都运行；应用任务保留分支保护登记的检查名称。

## main 分支保护

node scripts/configure-branch-protection.mjs 将 .github/main-protection.json 应用到 GitHub main 分支，需要 gh 登录和仓库管理员权限。脚本失败返回非零。
