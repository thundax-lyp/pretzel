# 微信代码上传密钥

将微信公众平台下载的代码上传私钥放到本目录。每个项目使用对应 AppID 的私钥，并使用以下文件名。

| 项目                | 文件名                               |
| ------------------- | ------------------------------------ |
| 翻翻动物园          | `flip-zoo-wechat-upload.key`         |
| 三缺一吗 · 团结引擎 | `mahjong-match-wechat-upload.key`    |
| 奇闻之境解谜器      | `talebound-solver-wechat-upload.key` |

本目录下的 `*.key` 由 Git 忽略。工作区里缺少私钥时，从对应 AppID 的微信公众平台获取并放入本目录。
