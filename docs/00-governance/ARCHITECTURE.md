# Architecture

## Scope

Pretzel 仓库维护微信小程序、小游戏及配套 Web 应用。架构规则不替代已确认产品需求，不将尚未实现的游戏能力描述为已交付。

- miniprograms/：微信客户端集合。包含微信原生小程序，以及使用 Cocos Creator 或团结引擎的独立小游戏工程。各工程的技术栈与运行约束见各工程目录的 AGENTS.md。
- apps/：Web 应用。
- packages/：跨端共享模块。
- scripts/：环境加载和开发辅助工具。
- backup/：用户归档资料，Git 忽略，不作为默认工程输入。
