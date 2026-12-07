---
title: "前端应用开发"
description: "从语义结构到 Vue 状态、API 边界与体验验证的十篇课程。"
track: fullstack
stage: "03-前端应用开发"
order: 3
date: 2026-12-07
sources:
  - "https://vuejs.org/guide/quick-start.html"
---

# 前端应用开发

## 前置与环境

先能编写 JavaScript 模块、理解 HTTP 和浏览器限制。本阶段先用独立 HTML 学结构与布局，再进入 Vue 3 + TypeScript。Vue 文章基于一个正常启动的 Vue TypeScript 项目，路由与状态管理篇分别需要 vue-router 和 Pinia。

若没有项目，可按 [Vue 官方快速开始](https://vuejs.org/guide/quick-start.html) 在新的练习目录执行 npm create vue@latest，选择 TypeScript，并为本阶段选择 Router 与 Pinia；随后进入生成目录执行 npm install、npm run dev。脚手架选项可能变化，保留生成的锁文件，以项目 package.json 的脚本为准。不要在现有项目上覆盖初始化。

## 学习顺序

1. [HTML语义与表单](./01-HTML语义与表单.md)
2. [CSS布局与响应式](./02-CSS布局与响应式.md)
3. [JavaScript异步](./03-JavaScript异步.md)
4. [TypeScript契约](./04-TypeScript契约.md)
5. [Vue响应式](./05-Vue响应式.md)
6. [Vue组件通信](./06-Vue组件通信.md)
7. [前端路由](./07-前端路由.md)
8. [状态管理](./08-状态管理.md)
9. [API客户端与错误处理](./09-API客户端与错误处理.md)
10. [无障碍与前端性能](./10-无障碍与前端性能.md)

## 结果与阶段验收

完成一个任务页面：有可用表单和响应式布局，组件通过契约通信，详情 URL 支持刷新，工作区选择在路由间共享，API 层检查 HTTP 结果与外部数据。任务事实最终来自服务端，前端状态负责展示与交互。

验收至少覆盖空输入、长文本、320 像素窄屏、只用键盘、接口 404、非法响应与快速切换详情。保存一次性能录制及主要发现。局部组件代码可直接试验；依赖真实 API 的片段需接好服务，不能仅凭类型检查宣称全流程完成。

[返回全栈课程](../index.md)
