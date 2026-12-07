---
title: "正则Symbol协议：字符串操作如何委派"
description: "正则Symbol协议：字符串操作如何委派的执行机制、边界与可运行实验。"
track: es6
stage: 07-字符串与正则进阶
order: 44
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/text-processing.html#sec-regexp-regular-expression-objects
---

# 正则Symbol协议：字符串操作如何委派

<MechanismDiagram id="es6-regexp-symbol-delegation" title="字符串匹配：Symbol委派与结果游标" />

**读图：** 先查相应Symbol入口，存在可调用方法时以对象为接收者委派；原生正则按其规则产生匹配，而自定义对象可以返回自己的结果。matchAll的返回游标继续按需推进，物化时才收集全部。属性读取和协议调用都可能执行外部代码，不能把未知对象当无副作用数据。

**标准范围：ES2015。** 实验基线为 Node.js 24，现代运行时支持不等于原始 ES2015。

## 方法名背后有协议入口
前置是Symbol与Reflect。字符串的match、search、replace、split等操作可通过相应Symbol方法委派给对象；对象不一定非要是原生RegExp。ES2020又为matchAll加入相应协议。理解委派能解释为什么“把一个对象传给字符串方法”会执行用户代码，而不只是自动转字符串。

原生正则实现这些入口，字符串方法先按规范检查并调用。自定义对象可改变结果类型和含义，所以公共函数若只接受正则，应明确校验契约，不把所有有同名属性的对象视为无副作用数据。Symbol不是安全私有能力。

## 完整实验
保存 regexp-protocol.mjs，执行：
```js
import assert from 'node:assert/strict'
const matcher = {
  [Symbol.match](text) { return { matched: text.startsWith('NOTE:'), input: text } },
}
assert.deepEqual('NOTE:hello'.match(matcher), { matched: true, input: 'NOTE:hello' })
const splitter = {
  [Symbol.split](text, limit) { return [text.toUpperCase(), limit] },
}
assert.deepEqual('ab'.split(splitter, 2), ['AB', 2])
console.log('string protocol delegation: passed')
```
预期通过。返回对象与普通数组的惯例不同，但协议允许自定义行为；调用者不能盲目访问固定捕获下标。接口一旦承诺特定返回结构，就应限制接受对象或规范化其结果。

## 还要保留接收者与参数
协议方法可能依赖this，调用时应按规范接收者执行，不要提取后无上下文调用。getter也可以在读取Symbol属性时抛错或产生副作用；因此“还没开始匹配”不代表没有执行外部代码。测试可以分别给入口设getter和方法，记录读取与调用次序。

这种机制适合受控库扩展，不适合让不可信配置携带任意函数。网络JSON通常没有可调用Symbol键；执行对象插件是另一种信任边界。拒绝与类型错误应保留，不要捕获一切返回空数组，损坏输入会被误当没有匹配。

## 练习与验收
实现一个只按逗号拆分但会验证最大项数的Symbol.split对象，测试空输入、超限与异常传播。解释它与原生正则的区别，以及为何不能把标准字符串API当作不会执行用户代码的纯数据读取。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：dotAll与多行：字符范围和锚点分工](./43-dotAll与多行锚点.md) · [下一课：进制与解析：字面量、全文转换和前缀读取](../08-数值与数组进阶/45-进制与数值解析.md)

