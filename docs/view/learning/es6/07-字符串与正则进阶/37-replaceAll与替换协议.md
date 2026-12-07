---
title: "replaceAll：匹配范围与替换值"
description: "replaceAll：匹配范围与替换值的执行机制、边界与可运行实验。"
track: es6
stage: 07-字符串与正则进阶
order: 37
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/text-processing.html#sec-string.prototype.replaceall
---

# replaceAll：匹配范围与替换值

<MechanismDiagram id="es6-regexp-symbol-delegation" title="字符串匹配：Symbol委派与结果游标" />

**读图：** 先查相应Symbol入口，存在可调用方法时以对象为接收者委派；原生正则按其规则产生匹配，而自定义对象可以返回自己的结果。matchAll的返回游标继续按需推进，物化时才收集全部。属性读取和协议调用都可能执行外部代码，不能把未知对象当无副作用数据。

**标准范围：ES2021。** 实验基线为 Node.js 24，现代运行时支持不等于原始 ES2015。

## 全部替换不等于所有文本语义
前置是正则与字符串。replaceAll处理所有非重叠匹配，返回新串；字符串模式按字面文本查找，正则模式要求全局标志。相比动态构造正则，字面字符串避免把用户输入中的点、括号等当模式语法，但替换值仍有独立规则。

替换字符串中某些美元序列会展开匹配内容。若需求是将某个用户文本原样插入，可以用函数返回替换值，而不把它解释成替换模板。此方法不替你完成HTML、SQL或Shell编码，输出仍需按目标协议处理。

## 完整实验
保存 replace.mjs，执行：
```js
import assert from 'node:assert/strict'
assert.equal('a.b.a'.replaceAll('.', '-'), 'a-b-a')
assert.throws(() => 'aba'.replaceAll(/a/, 'x'), TypeError)
assert.equal('aba'.replaceAll(/a/g, 'x'), 'xbx')
assert.equal('a'.replaceAll('a', '$&!'), 'a!')
assert.equal('a'.replaceAll('a', () => '$&!'), '$&!')
assert.equal('ab'.replaceAll('', '-'), '-a-b-')
console.log('literal and replacement contracts: passed')
```
最后空模式在码元边界插入分隔符，因此不应拿replaceAll空串当按Unicode字素拆分。正则没有g会报错，而旧replace只改首次，两者接口不能无条件互换。

## 输入、输出与失败
一个替换扩展成很长文本时，输出可能远大于输入。日志脱敏、模板填充和批量代码处理都应限制来源和结果规模。函数替换器会逐次执行，可以抛异常或产生副作用；后一次失败不会撤销前面已经发生的外部操作。尽量让替换函数保持纯计算。

replaceAll适合明确的字面占位符，不适合理解嵌套模板、JavaScript变量绑定或HTML结构。全局把foo改成bar会同时修改注释、字符串和无关标识。需要语法理解时使用解析器，先定义转换规则再验证行为。

## 练习与验收
写一个固定键的占位符替换器，替换值包含美元、反斜杠和尖括号时也原样返回。测试缺键与空模式，并为输出设置上限。验收区分匹配模式、替换模板和输出编码，不因方法名含All就忽略协议边界。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：边缘空白：清理规则与原文保留](./36-trimStart与trimEnd.md) · [下一课：matchAll：迭代匹配与游标归属](./38-matchAll与惰性结果.md)

