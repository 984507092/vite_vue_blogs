---
title: "React 从零到项目与源码"
description: "10 篇入门与项目课程衔接 26 份 React 源码资料整理的 27 个知识点，按五个阶段循序学习。"
stage: "学习路线"
source: "https://react.dev/learn/"
sourceType: "curated-route"
checkDate: "2026-12-04"
---

# React 从零到项目与源码

> 官方文档：[React 中文 API 参考](https://zh-hans.react.dev/reference/react)。源码课保留相应版本背景，现代 API 用法可从这里查询。

先会用组件解决问题，再完成一个独立项目，最后带着问题阅读内部实现。完全零基础从第一阶段开始；已经会写 React 的读者可先完成项目验收，再进入源码系列。

| 阶段 | 内容 | 学习结果 |
| --- | --- | --- |
| [01 入门与组件](./01-入门与组件/index.md) | 6 课：环境、JSX、Props、状态、表单列表、Effect | 能独立写交互组件 |
| [02 项目实战](./02-项目实战/index.md) | 4 课：React + TypeScript 个人知识清单 | 完整项目、源码下载与验证命令 |
| [03 源码起步](./03-源码起步/index.md) | 原系列 1–6：阅读方法、JSX、优先级、createRoot、render | 建立阅读入口与更新地图 |
| [04 调度与协调](./04-调度与协调/index.md) | 原系列 7–16：任务队列、Scheduler、虚拟 DOM、Fiber、时间切片 | 追踪渲染工作如何推进 |
| [05 Hooks 与并发](./05-Hooks与并发/index.md) | 原系列 17–26，拆为 11 个知识点：Effect、State、useMemo、useCallback、Ref、Transition、Suspense、Context | 解释使用规则背后的实现 |

## 来源与版本边界

前两阶段是为本路线补充的课程，公共用法参考 [React Learn](https://react.dev/learn/)与 [React API Reference](https://react.dev/reference/react)。项目示例采用 React 19 公共 API，依赖版本和运行要求见项目说明。

后三阶段是用户提供的 26 份本地源码文档，按知识点整理为 27 页，其中 useMemo 与 useCallback 分别成页，保留原始自然编号、正文、署名和技术图片外链。来源原写作日期未知，2026-12-04 仅为导入核对日期；不把来源作者的第一人称内容标为本站原创。

源码主要涉及 React 18 内部实现。React 19 的公共 API、行为与最佳实践请查官方文档；内部函数、文件布局和调度策略不能直接当作新版本契约。阅读时应把 tag 或 commit 记在自己的笔记中。

## 怎么判断学会了

- 入门阶段：不看答案写出带表单、列表、空态和不可变更新的组件。
- 项目阶段：完成添加、勾选、删除、搜索、筛选和刷新保留；记录测试、类型检查与浏览器操作的真实结果。
- 源码阶段：用一个最小示例提出问题，沿函数关系找到答案，并说明结论属于公共规则还是版本内部机制。

已有 [useState 笔记](/view/blogs/react/useState)可作为补充阅读；新读者按上述路线即可连续学习。

[从第一课开始](./01-入门与组件/01-环境与第一个页面.md) · [直接进入项目](./02-项目实战/index.md)
