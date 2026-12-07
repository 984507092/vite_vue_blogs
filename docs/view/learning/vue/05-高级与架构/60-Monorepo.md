---
title: "Monorepo：包边界、依赖与组件交付"
description: "以明确包接口管理多个应用和共享组件，避免只是目录放一起。"
track: vue
stage: "05-高级与架构"
order: 60
date: 2026-12-04
sources:
  - https://vuejs.org/guide/scaling-up/tooling.html
  - https://vuejs.org/guide/scaling-up/testing.html
---

# Monorepo：包边界、依赖与组件交付

<MechanismDiagram id="engineering-workspace-graph" title="Workspace：包依赖与任务依赖分别声明" />

**读图：** 上半图从contracts到domain再到应用，箭头表示提供的公开能力被消费者依赖。下半图是工具依据声明构造的任务顺序，先完成需要的依赖任务再运行消费者，输入和输出影响缓存。两张图相关但不完全相同：不是每个源码包都需要build任务，也不能从同仓推导共同部署或共享运行状态。

## 目标与前置

以明确包接口管理多个应用和共享组件，避免只是目录放一起。

前置：[59 主题系统：设计 Token 与样式契约](59-主题系统.md)；能读 JavaScript 对象、数组与函数。

## 单仓库不等于没有边界

Monorepo 在同一仓库管理多个包或应用，可统一工具、原子修改和共享组件。它不是把所有源码互相相对路径导入，也不必然需要复杂构建平台。先明确 apps、packages 的职责与依赖方向，公共包有导出接口，应用不反向被基础库依赖。目录整齐但依赖环仍会让工程难维护。

包管理 workspace 连接本地包，锁文件记录解析。共享 Vue 组件库通常将 vue 放 peerDependencies，避免打包另一份运行时；开发依赖仍用于测试。exports 控制公共入口，消费者不跨到内部 src 随意引用。类型与构建产物同步发布，CSS 入口也要清楚，不能 JS 可用但主题缺失。

构建有依赖图，先构建共享包再应用，缓存键包含输入与配置。根命令并行可能在低内存机器耗尽资源，测试与类型检查按需序列化。一个包失败不应通过放宽全仓 strict 掩盖；受影响验证和全量验证有不同目的，交付说明实际范围。

## 协作与发布

统一格式和测试提高一致性，包可独立版本或统一版本，按团队发布需求选择。共享组件破坏变更同步调用者，原子提交有价值；但一个仓库也可能造成所有团队被迫同时发版，要有兼容策略。权限与 CI 资源分配也需考虑，不能因为同仓就所有包都拥有全部密钥。

本工作台是现有博客中的独立示例项目，保留自己的 package.json 和锁文件，不把宿主依赖改成全新 monorepo。教学尊重现有结构，真正迁移需单独授权和计划。下面用简单依赖图检查无环，展示包边界可验证，而不修改用户仓库。

## 机制与设计

### 接口导出

公共入口稳定，内部路径不承诺。共享 UI 的 Vue 为 peer，避免多实例；发布前验证类型、样式和消费端构建。

### 任务图

构建按依赖排序，独立包可并行但受资源限制。缓存命中不替代必要测试，环境与锁变化要失效。

## 完整最小示例

验证三包依赖无环并给出构建顺序。

保存在 examples/vue-workbench/lessons/lesson_60.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_60.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
const graph = { tokens: [], ui: ['tokens'], app: ['ui'] }
const visiting = new Set(), done = new Set(), order = []
function visit(name) {
  if (!(name in graph)) throw new Error('unknown_package')
  if (visiting.has(name)) throw new Error('dependency_cycle')
  if (done.has(name)) return
  visiting.add(name)
  for (const dependency of graph[name]) visit(dependency)
  visiting.delete(name); done.add(name); order.push(name)
}
visit('app')
assert.deepEqual(order, ['tokens', 'ui', 'app'])
console.log(order)
```

### 输入与可观察结果

tokens、ui、app 顺序，依赖先于消费者。

只是任务图模型，不创建 workspace 或发布包。真实 monorepo 还需 exports、peer、锁与 CI 配置，迁移应独立验收。

## 常见故障与边界

跨包内部相对路径、重复 Vue、循环依赖、根命令无限并行、共享所有密钥。单仓不自动保证统一质量。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

给图加环与未知包测试拒绝。设计 UI 包 exports、peer 和样式入口，再用消费应用构建验证，保留宿主结构不随意迁移。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/scaling-up/tooling.html)
- [官方参考 2](https://vuejs.org/guide/scaling-up/testing.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[59 主题系统：设计 Token 与样式契约](59-主题系统.md)

下一课：[61 项目一：Vue 工作台工程与模块契约](../06-项目实战/61-工作台工程.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
