---
title: "Node双模块：type、扩展名与互操作"
description: "Node双模块：type、扩展名与互操作的协议机制、运行例子与生命周期边界。"
track: es6
stage: 10-生成器异步与模块加载
order: 79
date: 2026-12-07
sources:
  - https://nodejs.org/docs/latest-v24.x/api/esm.html
---

# Node双模块：type、扩展名与互操作

<MechanismDiagram id="es6-module-host-evaluation" title="Module加载：宿主解析与执行屏障" />

**读图：** 说明符先由浏览器或Node解析为身份，源码加载和解析后建立导入导出链接，再执行模块体。顶层await让初始化完成成为异步屏障，依赖者在相关结果完成后使用命名空间。循环可链接却可能过早读取，动态import的Promise也等待执行结果，不只是下载文件。

**标准范围：Node24宿主能力。** Node实验使用版本24；浏览器专用片段单独标注。

## 不只看文件里有没有import
前置是ESM和CommonJS。Node结合扩展名、最近package的type和相关解析规则确定模块模式。.mjs明确ESM，.cjs明确CommonJS；.js的上下文需要核对。配置文件和业务源码可分别采用合适模式，不必为形式统一盲目替换。

Node24可在满足条件时require同步ESM，但含顶层await的模块图不能被普通同步require等待。旧的“require永远不能加载ESM”不准确，新的“所有ESM都可require”同样错误。互操作还涉及命名导出识别、默认导出和缓存身份。

## 可运行模式实验
保存 node-modules.mjs，执行：
```js
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
assert.equal(typeof require('node:fs').readFile, 'function')
assert.equal(typeof import.meta.url, 'string')
const module = await import('data:text/javascript,export default 3;export const name="course"')
assert.equal(module.default, 3)
assert.equal(module.name, 'course')
console.log('module namespace and explicit CommonJS bridge: passed')
```
完整双文件夹具由下载包lessons与默认测试验证。这里data URL只验证ES模块命名空间，不替代真实包exports与文件解析。

## 导入CommonJS时
CommonJS的module.exports是运行结果对象，ESM导入通常能取得相应默认值；部分命名导出由静态识别提供，不能保证任意运行时动态属性都可命名导入并实时更新。消费不确定CJS包时应以作者公开入口和测试为准。

路径与包条件也不同。ESM相对路径常要明确扩展名，exports可以限制子路径。编辑器识别到类型，不表示运行文件存在；tsconfig路径别名也不自动让Node理解。输出格式、扩展名与package type需一致。

## 练习验收

CommonJS缓存键与ESM加载记录不是可以随意互换操作的一个普通Map。删除require.cache不保证已经被ESM导入的视图重新执行，更不更新其他消费者保存的旧对象。热更新系统还要管理模块图、依赖引用与资源清理，应用不应通过随手删缓存重启单例。

模块导出的名字与对象字段也有区别。ESM实时绑定反映导出者重新赋值；CommonJS导入者若先解构一个原始属性，之后可能只保留当时值。跨两种模式适配时，应优先测试实际使用的default和命名访问方式，不根据编辑器自动补全推断全部动态行为。
用.cjs导出对象、.mjs读取它，再对照命名空间中的default；构造一个含顶层await的ESM并在受控require中观察明确错误。验收记录Node版本、真实路径与模式，不能用打包器模拟结果替代Node宿主行为。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：浏览器模块：URL、链接与执行](./78-浏览器模块加载.md) · [下一课：模块循环：链接成功与初始化失败](./80-循环依赖与初始化.md)

