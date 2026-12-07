---
title: "Module Federation：远程模块与版本契约"
description: "理解运行时共享模块、Host/Remote 与兼容风险，不把动态 import 等同联邦。"
track: vue
stage: "05-高级与架构"
order: 57
date: 2026-12-04
sources:
  - https://module-federation.io/guide/start/
  - https://vuejs.org/guide/scaling-up/tooling.html
---

# Module Federation：远程模块与版本契约

<MechanismDiagram id="engineering-microfrontend-lifecycle" title="微前端：同文档生命周期与跨源消息分开" />

**读图：** 左列沿qiankun可信入口装载、挂载更新到卸载清理，右列沿跨源iframe建立窗口、验证消息再移除。props函数只用于同文档受控接口，postMessage则使用可克隆数据并检查origin、source与结构。两条路线不代表相同安全边界：同文档沙箱主要减少污染，不能执行任意不可信代码。

## 目标与前置

理解运行时共享模块、Host/Remote 与兼容风险，不把动态 import 等同联邦。

前置：[56 微前端：应用边界、挂载与隔离](56-微前端.md)；能读 JavaScript 对象、数组与函数。

## 运行时加载远程能力

Module Federation 让构建产物在运行时暴露和消费模块，常见角色是 host 与 remote。它可以服务微前端，也可共享组件或功能，但不是微前端全部架构。原生 import 一个 URL 只说明模块加载，联邦还涉及远程入口、模块映射、共享依赖和版本协商，不能将十行动态导入叫完整实现。

Host 依赖 remote 的公开契约，远程独立发布后仍需兼容。共享 Vue 等单例依赖可避免多运行时问题，但版本约束不满足时如何处理要明确；共享越多越耦合。remote 名称、暴露路径和类型需要版本管理，类型包更新不保证运行时远端仍符合。加载前后都应核对接口和失败。

远程模块是可执行代码，不是普通 JSON。来源、签名或发布信任、网络策略与回滚重要，不能让用户任意填 URL 后执行。远程可访问宿主环境能力，联邦不是安全沙箱。凭据和敏感上下文按最小需要传，后端仍授权。

## 故障与发布

remote 不可达、入口缓存旧、共享版本冲突和导出改名都可能失败。主应用提供降级和错误边界，不无限刷新；版本清单与可回滚发布比单纯捕获异常更可靠。观测记录 host/remote 版本与加载失败原因，不能只记录一个空白页。

本课以固定本地模块模拟接口握手，验证缺导出被拒绝，明确没有实际联邦插件。若真实采用，按官方对应构建插件配置 exposes、remotes 与 shared，在隔离示例仓库运行集成测试；不要把本课契约实验当已验证 Vite 联邦生产方案。

## 机制与设计

### 模块契约

明确导出名、参数、返回与版本，运行时检查关键能力。TypeScript 只检查编译时声明，远端独立变化仍需兼容验证。

### 依赖共享

共享单例减少重复但增加版本限制。是否 eager、singleton 等选项按实际实现文档，不跨插件盲目套配置。

## 完整最小示例

固定可信模块导入后验证 API 版本与函数。

保存在 examples/vue-workbench/lessons/lesson_57.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_57.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
const source = 'export const apiVersion=1; export function format(value){return "Value: "+value}'
const remote = await import('data:text/javascript,' + encodeURIComponent(source))
function validate(module) { if (module.apiVersion !== 1 || typeof module.format !== 'function') throw new Error('remote_contract_mismatch'); return module }
assert.equal(validate(remote).format(3), 'Value: 3')
assert.throws(() => validate({ apiVersion: 2 }))
console.log('remote interface validated; not a federation runtime')
```

### 输入与可观察结果

接口版本一通过，版本二拒绝，输出明确不是联邦运行时。

代码固定且可信，不执行用户 URL。它演示运行时契约校验，真实联邦加载和共享协商需要插件及集成环境。

## 常见故障与边界

动态 import 冒充联邦、远程任意 URL、类型声明当运行保证、共享 Vue 版本冲突。联邦不隔离恶意代码。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

设计 host/remote 版本兼容矩阵和失败降级。按官方选择插件时记录版本与实际集成测试，列本课未验证的网络和共享行为。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://module-federation.io/guide/start/)
- [官方参考 2](https://vuejs.org/guide/scaling-up/tooling.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[56 微前端：应用边界、挂载与隔离](56-微前端.md)

下一课：[58 组件库：基础、业务与页面分层](58-组件库封装.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
