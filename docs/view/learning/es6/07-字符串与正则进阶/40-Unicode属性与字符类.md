---
title: "Unicode属性转义：字符集合与模式"
description: "Unicode属性转义：字符集合与模式的执行机制、边界与可运行实验。"
track: es6
stage: 07-字符串与正则进阶
order: 40
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/text-processing.html#sec-patterns
---

# Unicode属性转义：字符集合与模式

<MechanismDiagram id="es6-regexp-position-and-context" title="正则：起点、上下文与字符范围" />

**读图：** 一次匹配先确定起点，再检查断言与主体字符规则；y要求从lastIndex处开始，前后行断言不把上下文计入普通匹配，m改变锚点而s改变点的范围。u涉及Unicode规则，仍不把lastIndex变成字素编号。不同条件要单独预测，避免无意叠加标志。

**标准范围：ES2018。** 实验基线为 Node.js 24，现代运行时支持不等于原始 ES2015。

## 字符类别不等于一个语言的所有文字规则
前置是u标志和码点。`\p{...}`与`\P{...}`按Unicode属性选择或排除字符集合，通常结合u或支持相应规则的v模式。它比把ASCII范围扩成几个汉字区间更有表达力，但不负责词法分析、姓名合法性或用户感知字素分割。

属性名和取值有精确拼写规则，不应随意省略或翻译。Letter与Script等属性回答不同问题，某个码点属于字母类别，不代表它在当前业务字段允许。名字、账号、程序标识符各有不同协议，先定义集合，再编写表达式。

## 可运行实验
保存 unicode-regexp.mjs，执行：
```js
import assert from 'node:assert/strict'
assert.equal(/^\p{Letter}+$/u.test('学习abc'), true)
assert.equal(/^\p{Letter}+$/u.test('学习2'), false)
assert.equal(/^\p{Script=Han}+$/u.test('学习'), true)
assert.equal(/^\w+$/u.test('学习'), false)
assert.equal(/^.$/u.test('e\u0301'), false)
console.log('Unicode properties are not grapheme segmentation: passed')
```
预期通过。加u不会让传统\w自动代表所有Unicode字母；组合重音由两个码点组成，属性匹配也不自动把它们合成一个字素。若需求接受重音名称，需要选择规范化及组合标记规则，并测试实际字符。

## v模式的后来扩展
ES2024的v标志扩展Unicode集合能力，包括相交、相减和部分字符串属性语义。它与u互斥，不是把u和v一起写就更严格。本课不把v当ES2018特性；先掌握码点属性，再按运行目标验证集合表达式，避免旧引擎解析失败。

Unicode数据版本与引擎更新还可能改变某些码点归类。若字段关系到安全身份，不能仅依赖“看起来同一个字”的显示，需处理混淆字符、规范形式及服务端权威规则。正则只提供局部结构验证，不证明输入者拥有该名称。

## 练习验收
设计一个展示标签规则，明确允许字母、组合标记、空格还是数字。覆盖中文、拉丁、重音、emoji与不可见码点，记录每个结果的原因；再解释为何不应把这条规则直接用于密码或所有人的真实姓名。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：String.raw：原始片段与插值边界](./39-String-raw与标签模板.md) · [下一课：命名捕获：字段语义与替换输出](./41-命名捕获与反向引用.md)

