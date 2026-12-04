---
title: "React + TypeScript 个人知识清单"
description: "四课完整实现添加、完成、删除、搜索、筛选与本地保存，并提供可下载源码。"
stage: "02-项目实战"
source: "https://react.dev/learn/thinking-in-react"
sourceType: "curated-route"
checkDate: "2026-12-04"
---

# React + TypeScript 个人知识清单

先完成[入门六课](../01-入门与组件/index.md)，再做一个可以独立运行的项目。项目按类型、纯函数、存储、组件和样式组织；完整源码已经提供，课程没有待填的核心实现。

**项目能力**：添加标题与主题、切换完成、删除、按标题或主题搜索、按状态筛选、空态、本地存储、损坏数据提示、窄屏表单和键盘焦点。

| 顺序 | 课程 | 本课交付 |
| --- | --- | --- |
| 01 | [项目约定与目录](./01-项目约定与目录.md) | 运行命令、类型、完整文件目录 |
| 02 | [状态与组件实现](./02-状态与组件实现.md) | 数据操作与完整界面 |
| 03 | [持久化与样式](./03-持久化与样式.md) | 存储错误处理、完整样式与手动检查 |
| 04 | [测试与交付](./04-测试与交付.md) | 行为断言、类型检查、构建与验收 |

<a href="../../../../learning/react-knowledge-list.zip" download>下载完整项目</a> · <a href="../../../../learning/react-knowledge-list/README.md" download>阅读源码说明</a>

在解压出的 `react-knowledge-list` 目录执行 `npm install`，再运行 `npm test`、`npm run check`、`npm run dev`。项目需要 Node.js >=22.18。数据只在当前浏览器站点保存，清理浏览器数据不会自动恢复。

运行代码与浏览器验收是不同的检查。每次学习以自己的终端输出和实际操作为准，不把纯函数测试当作完整浏览器证明。

[返回 React 总路线](../index.md) · [下一阶段：源码起步](../03-源码起步/index.md)
