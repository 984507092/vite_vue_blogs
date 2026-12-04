---
title: "响应式与组件"
description: "ref：值容器、解包与替换、reactive：代理对象与状态所有权、toRef：一个属性的持续连接、toRefs：解构响应式对象的接口、readonly：只读视图与修改入口、computed：派生状态、缓存与纯计算、watch：显式来源、回调与清理、watchEffect：自动依赖与副作用作用域、生命周期：挂载、更新与卸载清理、Props：单向数据流与本地草稿、Emits：组件事件与载荷契约、Slots：内容分发、作用域与渲染职责、样式：scoped、动态 class 与 CSS 变量、Composables：可复用状态逻辑与清理、provide 与 inject：依赖注入和所有权"
track: vue
stage: "02-响应式与组件"
order: 0
date: 2026-12-04
sources:
  - https://vuejs.org/guide/introduction.html
---

# 响应式与组件

每个知识点独立成页，先理解机制，再运行完整示例与失败分支。按实际结果记录验收，不把目录和编译当业务完成。

| 顺序 | 知识点 | 目标 |
| --- | --- | --- |
| 12 | [ref：值容器、解包与替换](./12-ref.md) | 理解 ref 的 .value、深层转换与模板解包，正确保存可替换状态。 |
| 13 | [reactive：代理对象与状态所有权](./13-reactive.md) | 理解 reactive 的对象限制、解构问题与整体替换策略。 |
| 14 | [toRef：一个属性的持续连接](./14-toRef.md) | 用 toRef 保持单个属性引用，区分连接、拷贝与只读 getter。 |
| 15 | [toRefs：解构响应式对象的接口](./15-toRefs.md) | 用 toRefs 暴露多个字段，理解可枚举快照和组合函数返回约定。 |
| 16 | [readonly：只读视图与修改入口](./16-readonly.md) | 通过只读状态和显式动作维护所有权，理解它不等于安全权限或深冻结。 |
| 17 | [computed：派生状态、缓存与纯计算](./17-computed.md) | 用依赖驱动计算值，避免重复状态和有副作用的 getter。 |
| 18 | [watch：显式来源、回调与清理](./18-watch.md) | 观察明确数据源并管理外部副作用，避免深监听和异步竞态。 |
| 19 | [watchEffect：自动依赖与副作用作用域](./19-watchEffect.md) | 理解自动收集同步读取依赖，选择 watch 或 watchEffect 并正确清理。 |
| 20 | [生命周期：挂载、更新与卸载清理](./20-生命周期.md) | 按组件寿命管理 DOM 与外部资源，理解 nextTick 和实例创建时机。 |
| 21 | [Props：单向数据流与本地草稿](./21-Props.md) | 定义组件输入与所有权，区分直接读取、派生值和可取消编辑草稿。 |
| 22 | [Emits：组件事件与载荷契约](./22-Emits.md) | 通过声明事件传递意图，避免父子状态隐式双写和事件透传混乱。 |
| 23 | [Slots：内容分发、作用域与渲染职责](./23-Slots插槽.md) | 使用默认、具名与作用域插槽，让组件复用结构而不控制所有内容。 |
| 24 | [样式：scoped、动态 class 与 CSS 变量](./24-样式与scoped.md) | 理解选择器改写和主题继承，避免全局污染与脆弱穿透。 |
| 25 | [Composables：可复用状态逻辑与清理](./25-Composables.md) | 封装有状态逻辑而保留依赖、生命周期和类型边界，理解与 mixin 的差异。 |
| 26 | [provide 与 inject：依赖注入和所有权](./26-ProvideInject.md) | 在深层组件传递受控依赖，避免无限 props 与隐式全局可写状态。 |

[返回 Vue 总路线](../index.md)
