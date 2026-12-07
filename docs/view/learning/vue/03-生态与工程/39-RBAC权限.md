---
title: "RBAC 权限：菜单、按钮与服务端边界"
description: "用统一权限函数驱动界面，明确前端角色模拟不构成真实安全系统。"
track: vue
stage: "03-生态与工程"
order: 39
date: 2026-12-04
sources:
  - https://router.vuejs.org/guide/advanced/navigation-guards.html
  - https://pinia.vuejs.org/core-concepts/
---

# RBAC 权限：菜单、按钮与服务端边界

<MechanismDiagram id="vue-router-guard-dynamic-rematch" title="路由守卫：进入决策与动态重匹配" />

**读图：** 左列从目标地址进入路由匹配与守卫，身份、权限或依赖未就绪时，可以取消、重定向或等待。右列是动态注册分支：先按可信权限快照登记允许路由，再明确重新导航到目标，使匹配器使用新表；单纯 addRoute 不等于当前已匹配结果自动更新。守卫只控制前端体验，每个服务端资源仍要独立授权；撤权时要处理已打开页面、缓存与进行中的请求。

## 目标与前置

用统一权限函数驱动界面，明确前端角色模拟不构成真实安全系统。

前置：[38 请求：Fetch、状态与异步竞态](38-请求与竞态.md)；能读 JavaScript 对象、数组与函数。

## 角色映射到能力

RBAC 通过角色分配权限，界面根据能力决定菜单和按钮。直接在每处写 role===admin 会散落规则，增加新角色很难维护；定义 permission，如 forms:edit，再由角色映射。组件问能否编辑，而不猜角色等级。资源归属等细粒度规则还需要服务端与对象上下文，RBAC 不是所有授权需求的完整答案。

前端统一 can 函数供菜单、按钮与守卫使用，避免菜单隐藏但地址可进，或按钮可点却守卫拒绝。动态路由注册和移除跟随权限变化，当前失权页面要离开并清理敏感数据。会话未加载不能默认放行，权限失败应有明确状态，不把它当空列表。

真实后端在每次请求校验当前主体、操作和资源，不能相信浏览器传来的 role。用户能修改 JavaScript 和本地存储，隐藏按钮只改善体验。敏感数据不应先发到浏览器再用 v-if 隐藏，服务端查询过滤才是数据边界。角色切换演示没有登录、token 或真实用户表。

## 权限时效与撤销

权限会变化，缓存有有效期，退出和项目切换清理。并发请求在撤权后晚到，不能继续填充敏感 store；用主体版本或请求身份防回写。长时间打开页面执行关键动作前再核对，批准也绑定具体内容与目标。曾经管理员不代表今天仍有许可。

测试包含允许与拒绝，不只管理员成功。接口拒绝需展示清楚，前端预检查通过但服务端拒绝是正常竞态，不应静默自动换账号。日志记录必要权限决策，不暴露他人资源存在性。下面演示纯权限映射，工作台另有动态路由真实测试。

## 机制与设计

### 能力语言

permission 表达动作，角色只负责组合。接口保持最小、可枚举，未知权限默认拒绝，不用字符串包含关系猜。

### 双层检查

界面检查减少无效操作，服务端检查保护真实资源。二者规则需一致但不能互相替代，冲突时以后端当前事实为准。

## 完整最小示例

角色与权限纯函数，未知能力不放行。

保存在 examples/vue-workbench/lessons/lesson_39.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_39.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
const permissions = { viewer: ['view'], editor: ['view', 'edit'], admin: ['view', 'edit', 'manage'] }
function can(role, action) { return permissions[role]?.includes(action) ?? false }
assert.equal(can('viewer', 'edit'), false)
assert.equal(can('admin', 'manage'), true)
assert.equal(can('unknown', 'view'), false)
console.log({ viewerEdit: can('viewer', 'edit'), adminManage: can('admin', 'manage') })
```

### 输入与可观察结果

访客编辑 false，管理员管理 true，未知角色拒绝。

这是本地策略示例，没有认证账户。真正服务端不能接受客户端 role 当依据，应从可信身份和权限存储取得。

## 常见故障与边界

隐藏即安全、角色字符串散落、未加载默认允许、退出不清动态路由都常见。前端环境变量不能保存服务端秘密。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

为两角色三个权限建矩阵测试，未知一律拒绝。测试管理员降级后路由移除、当前页离开，旧请求不能回填敏感数据。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://router.vuejs.org/guide/advanced/navigation-guards.html)
- [官方参考 2](https://pinia.vuejs.org/core-concepts/)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[38 请求：Fetch、状态与异步竞态](38-请求与竞态.md)

下一课：[40 错误处理与测试：行为、边界与证据](40-错误处理与测试.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
