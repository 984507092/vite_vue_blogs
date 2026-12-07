---
title: "dotAll与多行：字符范围和锚点分工"
description: "dotAll与多行：字符范围和锚点分工的执行机制、边界与可运行实验。"
track: es6
stage: 07-字符串与正则进阶
order: 43
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/text-processing.html#sec-regexp.prototype.dotall
---

# dotAll与多行：字符范围和锚点分工

<MechanismDiagram id="es6-regexp-position-and-context" title="正则：起点、上下文与字符范围" />

**读图：** 一次匹配先确定起点，再检查断言与主体字符规则；y要求从lastIndex处开始，前后行断言不把上下文计入普通匹配，m改变锚点而s改变点的范围。u涉及Unicode规则，仍不把lastIndex变成字素编号。不同条件要单独预测，避免无意叠加标志。

**标准范围：ES2018。** 实验基线为 Node.js 24，现代运行时支持不等于原始 ES2015。

## s与m解决两个维度
前置是正则元字符。s标志让点可以匹配包括行终止符在内的相应字符，m则改变开头结尾锚点对行边界的处理。开启m不会让点跨行，开启s也不会让锚点自动按每行匹配。两者常在文本提取一起出现，更要分开预测。

u决定Unicode相关解析与码点行为，因此s与u还可以协作处理单个代理对字符。单独s下点的单位仍不能被一概理解为用户可见字符；组合emoji可能由多个码点组成。每个标志有自己的语义，不是“越多越兼容”。

## 完整实验
保存 dotall.mjs，执行：
```js
import assert from 'node:assert/strict'
assert.equal(/^a.b$/.test('a\nb'), false)
assert.equal(/^a.b$/s.test('a\nb'), true)
assert.equal(/^b$/m.test('a\nb\nc'), true)
assert.equal(/^b$/s.test('a\nb\nc'), false)
assert.equal(/^.$/s.test('😀'), false)
assert.equal(/^.$/su.test('😀'), true)
console.log('s, m and u have separate roles: passed')
```
预期通过。逐项只改变一个标志，比把所有模式都加gimsu后碰结果更容易定位机制。g又引入游标状态，做重复字段校验时不要无意复用一个带g的正则。

## 提取多行内容的陷阱
贪婪点星会尽量延长，再根据后续约束回溯。对重复结束标记，可能匹配到最后一处而非最近一处；改成惰性也不等于解析嵌套结构。HTML、源码块和递归括号更适合专门解析器，不能因s能跨行就用它处理任意层级。

文本输入的换行可能是LF、CRLF或其他行终止符，测试应覆盖实际协议。处理文件字节时还要先正确解码；正则在字符串层运行，不能修复被分块错误解码损坏的字符。

## 练习验收
为受控BEGIN/END日志片段设计提取器，明确定义是否允许嵌套、重复块及空内容。对多种换行和两个结束标记预测匹配范围。验收能分别解释字符匹配范围、锚点位置、量词策略与输入语言限制。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：后行断言：上下文检查与零宽匹配](./42-后行断言.md) · [下一课：正则Symbol协议：字符串操作如何委派](./44-正则的Symbol协议.md)

