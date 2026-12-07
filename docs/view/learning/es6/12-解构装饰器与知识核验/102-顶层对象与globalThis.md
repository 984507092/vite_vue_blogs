---
title: "顶层对象与globalThis：环境与绑定"
description: "顶层对象与globalThis：环境与绑定的独立机制、反例与可复现实验。"
track: es6
stage: 12-解构装饰器与知识核验
order: 102
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/global-object.html
---

# 顶层对象与globalThis：环境与绑定

<MechanismDiagram id="es6-binding-initialization" title="词法绑定：环境建立与初始化" />

**读图：** 左侧按进入作用域、建立绑定和执行初始化推进；右侧区分初始化前读取与完成后读取。箭头表示执行时刻，不能将声明前的名字当成不存在而去读外层。循环每轮绑定与对象共享又是另一层，const只约束重新赋值。

**范围：ES2020 globalThis；词法绑定 ES2015。** Node实验基线为24，库模型与原生语言能力分别说明。

## 顶层变量不全是全局属性
前置是let、const与模块。globalThis提供跨宿主取得全局this值的标准入口，不必在浏览器写window、Node写global。但它不统一宿主API：取得全局对象不表示Node也有document，浏览器也没有Node文件系统。浏览器WindowProxy还包含自己的宿主细节，不能按普通空对象想象。

模块顶层this为undefined，顶层声明属于模块环境；浏览器普通脚本的var与let又有不同全局记录关系。因此“顶层定义一个变量就能用window.name访问”不是通用规则。模块化帮助隔离命名，不应为了共享配置全部挂globalThis。

## 可运行实验
保存 global.mjs，执行：
```js
import assert from 'node:assert/strict'
const moduleOnly = 7
assert.equal(this, undefined)
assert.equal(Object.hasOwn(globalThis, 'moduleOnly'), false)
assert.equal(typeof globalThis.setTimeout, 'function')
const key = Symbol('course-global')
try {
  globalThis[key] = { value: moduleOnly }
  assert.equal(globalThis[key].value, 7)
} finally { delete globalThis[key] }
console.log('module bindings and global properties differ: passed')
```
预期通过。Symbol只是减少命名碰撞，Reflect仍能枚举，不是安全秘密。示例清理自己创建的唯一键，不修改宿主默认属性。

## 全局状态与生命周期
服务器globalThis在同进程请求间共享，不应保存currentUser。测试、热更新和多进程又可能产生不同实例，既不能认定每次请求全新，也不能认定跨所有进程共用。共享缓存必须有键、容量与失效，用户身份随请求传递。

兼容旧环境时直接访问未定义globalThis可能报错，可先typeof判断；真正全局API补齐需符合宿主和打包策略。不要用Function('return this')接收外部表达式来探测，严格CSP环境也可能限制动态执行。

## 验收
分别在Node ESM、CJS和受控浏览器普通脚本中记录顶层绑定，不把一个环境结果当全部。说明模块导出、全局注册与依赖注入的用途差异，验证清理后不残留自己的状态。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：模板编译：有限占位符与上下文编码](../11-规格提案与编程实践/101-模板编译与安全输出.md) · [下一课：对象解构：重命名、缺省与读取顺序](./103-对象解构重命名与默认值.md)

