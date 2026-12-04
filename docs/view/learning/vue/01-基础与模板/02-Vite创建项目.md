---
title: "使用 Vite 创建 Vue 与 TypeScript 项目"
description: "检查运行环境，建立可复现工程，理解开发、检查、构建和预览命令。"
track: vue
stage: "01-基础与模板"
order: 2
date: 2026-12-04
sources:
  - https://vite.dev/guide/
  - https://vuejs.org/guide/scaling-up/tooling.html
---

# 使用 Vite 创建 Vue 与 TypeScript 项目

## 目标与前置

检查运行环境，建立可复现工程，理解开发、检查、构建和预览命令。

前置：[1 Vue 的定位与渐进式应用](01-Vue定位.md)；能读 JavaScript 对象、数组与函数。

## 先确认解释器再建项目

Vite 是开发与构建工具，不是 Vue 的另一个名称。它处理模块、资源与开发服务，Vue 插件处理 SFC。官方版本要求会变化，创建最新模板前先看当前 Vite 文档与终端提示。本课程工作台固定 Vite 6.4.1、Vue 3.5.47 和 TypeScript 5.9.3，要求 Node.js 至少二十二点十二；这是可复现教学组合，不宣称所有未来模板都用相同版本。

新项目可执行 npm create vite@latest my-vue-app -- --template vue-ts，进入目录 npm install、npm run dev。首次安装后保存锁文件，后续用 npm ci 还原。已有仓库不要直接覆盖 package.json，也不要把本工作台依赖安装到博客根目录。独立 examples/vue-workbench 有自己的清单和锁文件，避免影响现有主题。

开发服务负责热更新，不等于生产服务。类型检查由 vue-tsc 执行，构建生成 dist，preview 预览已生成产物。模板不同 scripts 可能不同，先读 package.json 再运行；不能因为 dev 能打开就说类型检查通过，Vite 的转译不等于完整 TypeScript 检查。

## 文件和环境要可解释

index.html 提供挂载容器，src/main.ts 创建应用，App.vue 是根组件，vite.config.ts 配插件，tsconfig.json 配类型。资源可由模块导入交构建处理，也可放 public 原样复制，两者路径规则不同。部署子目录时配置 base，不应临时手改打包文件里的哈希路径。

环境故障先读终端：Node 过旧、端口占用、依赖缺失、权限或代理问题各有不同原因。不要为解决安装错误关闭严格类型或随意删除用户文件。端口以实际输出为准，开发服务自动换端口后，另一个旧标签仍可能指向旧进程；验证需看当前页面与特征行为。

本课示例只替换 App.vue，不需要另装 UI 库。创建工程与修改组件是两步，先确认空模板运行，再改一处验证热更新。这样出错时能分清环境问题还是组件问题，避免一次粘贴大量文件后无法定位。

## 机制与设计

### 开发与构建

开发按需转换模块，生产构建做打包与资源优化。开发可运行并不证明部署 base、路由回退和缓存策略正确，构建后仍需预览及目标环境验收。

### 依赖锁定

清单描述版本要求，锁文件记录解析结果。升级要有理由、类型与测试验证，不能把 latest 当长期稳定版本。教学报告记录实际运行版本而非泛称最新版。

## 完整最小示例

创建 vue-ts 模板后，将根组件换成环境确认页。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_02.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
const environment = import.meta.env.MODE
const title: string = 'Vue 环境已连接'
</script>
<template><main><h1>{{ title }}</h1><p>当前模式：{{ environment }}</p></main></template>
```

### 输入与可观察结果

dev 模式显示 development，生产预览显示 production；以实际构建环境为准。

import.meta.env 在构建中注入，不是运行时读取服务器秘密。后续环境变量课展开暴露规则。先看到此页面，再运行项目 typecheck 和 build。

## 常见故障与边界

终端 node 版本不满足时先更新，不改模板掩盖。依赖装错目录会污染宿主仓库；dev 服务可达不证明加载新代码，需实际修改标题核对。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

记录 Node、npm 与依赖版本，运行 typecheck 和 build，比较 dev 与 preview 模式。将锁文件纳入交付，并说明子目录部署 base 应在哪里设置。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vite.dev/guide/)
- [官方参考 2](https://vuejs.org/guide/scaling-up/tooling.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[1 Vue 的定位与渐进式应用](01-Vue定位.md)

下一课：[3 单文件组件 SFC 与 script setup](03-单文件组件SFC.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
