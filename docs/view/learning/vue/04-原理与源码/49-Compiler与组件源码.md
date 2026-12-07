---
title: "Compiler：模板解析、转换与代码生成"
description: "理解真实 SFC 编译链路与编译优化，区分编译期和运行期。"
track: vue
stage: "04-原理与源码"
order: 49
date: 2026-12-04
sources:
  - https://vuejs.org/guide/extras/rendering-mechanism.html
  - https://vuejs.org/guide/scaling-up/sfc.html
  - https://vuejs.org/guide/extras/reactivity-in-depth.html
---

# Compiler：模板解析、转换与代码生成

<MechanismDiagram id="vue-sfc-compiler-runtime-contract" title="SFC编译信息如何帮助运行时更新" />

**读图：** 左列是构建阶段：SFC 分块后，脚本宏与模板分别进入相应转换；模板 AST 经过节点转换再生成 render 代码，适用时附带静态提升、patch flag 或动态节点信息。右列是执行阶段：组件 setup 建立实例绑定，render 产生 VNode，patch 消费编译信息缩小需要检查的范围。优化标记不是所有输入都存在的普遍保证；运行时编译或手写 render 也必须走适用的路径。

## 目标与前置

理解真实 SFC 编译链路与编译优化，区分编译期和运行期。

前置：[48 Scheduler：批处理、微任务与 nextTick](48-Scheduler.md)；能读 JavaScript 对象、数组与函数。

## 模板到界面的链路

模板编译通常经历解析成 AST、转换分析和生成渲染函数。SFC 编译还处理 script setup、样式与作用域信息，Vite 插件连接这些步骤。编译器能标静态与动态部分，运行时按提示减少工作。模板不是每次状态更新重新解析字符串，理解这一点能避免把编译和渲染耗时混为一谈。

组件实例保存 props、slots、setup 状态、渲染 effect 和子树等运行信息。挂载先建实例、初始化输入、执行 setup、建立渲染，更新时依赖触发作业并 patch 新旧子树。VNode 是描述，实例是状态容器，DOM 是宿主输出；三者关联但不能互换。生命周期围绕这些阶段发生。

源码结构可从 packages/reactivity、runtime-core、runtime-dom、compiler-core、compiler-dom、compiler-sfc 和 shared 入手，具体目录随版本核对。带问题追踪：ref 写入如何到组件作业，模板动态字段如何生成提示。不要从第一提交漫无目的读，也不要把当前主分支当项目正在用的版本。

## 编译优化的限制

静态提升、patch flags 和 block tree 等优化依赖模板结构，手写 render 可能少一些编译提示，但并非总慢。动态组件、插槽和分支需要运行时处理，不能只看生成代码短长判断性能。内部标记不是稳定公共 API，业务不应硬编码位值或调用内部函数。

本课用真实 compiler-sfc 解析和编译模板，检查产物存在，而不是自制字符串替换叫编译器。它不执行产物，也不等于完整应用类型检查；工作台编译脚本会额外检查所有 SFC。阅读实例链路应结合真实源码断点与最小例子，记录版本。

## 机制与设计

### 编译与运行

编译做结构分析，运行处理当前状态与宿主节点。生产构建通常预编译模板，运行时编译版本有额外体积与信任要求，不编译不可信用户模板。

### 源码边界

内部文件和函数不是公共保证，记录依赖版本和 commit。教学简图帮助定位，真实结论回具体源码和测试，不以旧文章替当前实现。

## 深入设计与验证

### 解析与转换职责

解析器识别标签、属性和表达式边界，转换阶段处理指令、作用域与优化信息，代码生成输出渲染模块。错误定位应保留源码位置，不能用字符串替换假装支持所有模板语法。SFC 还有 script setup 宏与样式，单独 compileTemplate 不等整个文件语义完整。

### 不可信模板

模板会生成可执行表达式，不能把用户上传字符串当可信组件直接编译运行。低代码配置应使用受控 schema 映射组件，限制类型与属性；若确需用户代码，需要独立执行隔离和权限，不靠 Vue 模板转义保证安全。

### 产物审阅

对同一模板逐次加入插值、动态 class 和列表，观察生成代码差异，记录编译器版本。看 flag 的用途即可，业务不硬编码内部数值；真实性能还要结合运行时路径和 DOM 成本。

## 核心边界再验证

### 编译产物与类型诊断

编译器可生成合法 JavaScript，但组件参数和事件仍可能类型不匹配。vue-tsc 才检查跨模板类型，Vite 转译不会替代。课程课例说明编译范围，项目自身另跑严格类型；不要把 parse 无错误写成所有类型和运行逻辑均正确。

### 编译错误的报告

保留文件名、源码行和阶段信息，区分解析失败、宏转换失败与类型失败。只返回一个构建失败会让读者无法定位，完整诊断比反复重装依赖更有帮助。

## 完整最小示例

真实解析 SFC 并编译模板，输出是否有 render。

保存在 examples/vue-workbench/lessons/lesson_49.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_49.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { parse, compileTemplate } from '@vue/compiler-sfc'
const source = '<script setup>const name = "Vue"</script><template><h1>{{ name }}</h1></template>'
const parsed = parse(source)
assert.equal(parsed.errors.length, 0)
const result = compileTemplate({ source: parsed.descriptor.template.content, filename: 'Lesson.vue', id: 'lesson' })
assert.equal(result.errors.length, 0)
assert(result.code.includes('render'))
console.log('SFC parsed and template compiled')
```

### 输入与可观察结果

真实编译无错误后打印成功。产物未挂载，不能证明界面行为。

compiler-sfc 处理源结构，compileTemplate 生成模块代码。script setup 类型与完整绑定分析需 compileScript 等步骤，统一校验脚本会处理。

## 常见故障与边界

把模板字符串替换称完整编译、读取主分支与依赖不符、内部 flag 写进业务、编译不可信模板。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

增加动态 class、条件与列表，查看生成差异。按锁定版本画 ref 到渲染作业调用链，区分公共 API、内部实现和教学省略。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/extras/rendering-mechanism.html)
- [官方参考 2](https://vuejs.org/guide/scaling-up/sfc.html)
- [官方参考 3](https://vuejs.org/guide/extras/reactivity-in-depth.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[48 Scheduler：批处理、微任务与 nextTick](48-Scheduler.md)

下一课：[50 组件实例：Setup 状态、渲染与卸载](50-组件实例.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
