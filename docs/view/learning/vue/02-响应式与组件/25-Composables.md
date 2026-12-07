---
title: "Composables：可复用状态逻辑与清理"
description: "封装有状态逻辑而保留依赖、生命周期和类型边界，理解与 mixin 的差异。"
track: vue
stage: "02-响应式与组件"
order: 25
date: 2026-12-04
sources:
  - https://vuejs.org/guide/reusability/composables.html
  - https://vuejs.org/guide/essentials/lifecycle.html
---

# Composables：可复用状态逻辑与清理

<MechanismDiagram id="vue-component-effect-resource-scope" title="组件、effect作用域与活动资源" />

**读图：** 左列是通常组件生命周期：setup 建立状态与同步创建的响应式副作用，挂载后取得DOM资源，最终卸载时停止组件管理的副作用并清理外部资源。右列是 KeepAlive 的额外分支：停用保留实例，不能当作卸载，轮询和订阅可能需要主动暂停；再次激活时恢复，但要避免重复登记。手动 effectScope、异步创建的 watcher及外部库监听不应无条件假定都由组件自动管理。

## 目标与前置

封装有状态逻辑而保留依赖、生命周期和类型边界，理解与 mixin 的差异。

前置：[24 样式：scoped、动态 class 与 CSS 变量](24-样式与scoped.md)；能读 JavaScript 对象、数组与函数。

## 复用的是逻辑，不是所有状态共享

composable 是利用 Composition API 封装可复用状态逻辑的函数，通常以 use 开头。每次调用可创建独立 ref，也可显式访问共享 store，二者要说明。不要把普通工具函数都冠名 use，纯计算无需响应式生命周期。目标是把输入、输出与资源清理做清楚，而不是把页面脚本机械分几个文件。

相比 mixin，组合函数显式导入与返回，变量来源更清楚，命名冲突更容易处理。mixin 是历史复用机制，仍可阅读旧项目，但新组合式代码通常优先 composable。迁移时核对 this、钩子和共享状态，不是简单把同名方法复制进函数。旧约定仍需保留行为验证。

输入可接值、ref 或 getter，接口要明确是否持续追踪。内部 toValue 或 watchEffect 读取让响应关系保留；若一开始解包成普通值，后续更新不生效。输出常用普通对象装 ref，调用方解构不丢关系；暴露只读值和动作可保护所有权。不要同时返回可写源与受控动作却没说明规则。

## 生命周期必须可用

涉及 onMounted、onUnmounted 的 composable 应在 setup 同步调用，外部脚本使用需独立 stop 或 effectScope。请求、计时器与全局监听都要清理，重用逻辑不能重用泄漏。测试分别验证两实例独立、输入变化和停止后无副作用，不只测初值。

抽象应由重复需求驱动。只出现一次且与页面强耦合的逻辑，过早提成万能 composable 会增加参数和条件。先做一个具体可靠版本，出现第二种使用再找共同点；保留业务差异而不是把所有东西装进配置对象。

## 机制与设计

### 实例独立

函数内部创建 ref，每次调用独立；模块顶层创建则共享。二者对 SSR 和多应用有不同影响，命名不能代替文档说明。

### 输入契约

需要持续关系就接 ref/getter，纯快照就接值。是否写回也要声明，读取型 composable 不应偷偷修改调用方状态。

## 完整最小示例

两次调用计数器各自独立，动作封装约束。

保存在 examples/vue-workbench/lessons/lesson_25.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_25.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { readonly, ref } from 'vue'
function useCounter(initial = 0) {
    const count = ref(initial)
    function increment() { count.value += 1 }
    function reset() { count.value = initial }
    return { count: readonly(count), increment, reset }
}
const first = useCounter(1)
const second = useCounter(10)
first.increment()
assert.equal(first.count.value, 2)
assert.equal(second.count.value, 10)
first.reset()
console.log(first.count.value, second.count.value)
```

### 输入与可观察结果

重置后分别一和十，修改第一份不影响第二份。

状态在函数内部而非模块单例，readonly 限制外部通过返回值改动。真实定时器 composable 还需生命周期清理与 stop。

## 常见故障与边界

解包输入丢依赖、模块状态意外共享、异步创建钩子和没有清理都常见。抽象过早会变成难维护配置框架。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

实现 useDocumentTitle，接 getter，修改时同步并卸载恢复。测试两个实例和清理顺序，说明普通纯格式函数为何无需 composable。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/reusability/composables.html)
- [官方参考 2](https://vuejs.org/guide/essentials/lifecycle.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[24 样式：scoped、动态 class 与 CSS 变量](24-样式与scoped.md)

下一课：[26 provide 与 inject：依赖注入和所有权](26-ProvideInject.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
