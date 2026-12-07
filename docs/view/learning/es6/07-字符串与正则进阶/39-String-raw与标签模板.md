---
title: "String.raw：原始片段与插值边界"
description: "String.raw：原始片段与插值边界的执行机制、边界与可运行实验。"
track: es6
stage: 07-字符串与正则进阶
order: 39
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/text-processing.html#sec-string.raw
---

# String.raw：原始片段与插值边界

<MechanismDiagram id="es6-tagged-template-fragments" title="标签模板：静态片段与动态值" />

**读图：** 模板求值先准备静态片段视图，再执行插值表达式；标签收到片段数组和各个原始插值值，决定返回文本还是其他结构。String.raw只是按原始片段拼接，并不阻止插值求值。有限模板编译器可缓存静态结构，但每次输出仍要按目标上下文编码。

**标准范围：ES2015。** 实验基线为 Node.js 24，现代运行时支持不等于原始 ES2015。

## 原始的是模板片段
前置是模板字符串与标签模板。标签接收静态片段及独立插值，片段数组还带raw视图。普通片段是处理转义后的值，raw保存源中相应转义写法；String.raw按raw片段与插值拼接。它不是读取原始文件字节，也不会阻止插值表达式求值。

字符串里的反斜杠常经历多层解释，例如JavaScript源码和正则模式。raw可以减少一层写法混淆，但动态插值仍需根据目标转义。不能认为用了String.raw，用户输入就不会成为正则元字符或SQL结构。

## 完整实验
保存 raw.mjs，执行：
```js
import assert from 'node:assert/strict'
const path = String.raw`C:\notes\new`
assert.equal(path.includes('\n'), false)
assert.equal(path.includes('\\n'), true)
function inspect(parts, ...values) {
  return { cooked: parts[0], raw: parts.raw[0], values }
}
const details = inspect`line\n${2 + 3}`
assert.equal(details.cooked, 'line\n')
assert.equal(details.raw, 'line\\n')
assert.deepEqual(details.values, [5])
console.log('raw fragments and evaluated values: passed')
```
预期通过。代码块中的换行转义对应两种实际字符串：cooked含真正换行，raw含反斜杠与n。插值仍得到数字五，标签可以选择保留原类型，而String.raw最终会把参与拼接的值转成文本。

## 标签协议与版本
ES2018放宽了标签模板中的某些非法转义处理，使标签有机会查看raw而cooked可能为undefined；普通未标记模板不能因此接受任意非法转义。遇到转义错误先确认是标签还是普通模板，不要将现代解析器行为倒写成ES2015全部规则。

相同模板位置的模板对象有稳定语义，库可据此缓存解析后的静态结构；但缓存键只代表静态模板，动态值依旧变化。数据库标签的安全来自参数绑定，不来自缓存或raw。标签也可能返回对象或函数，普通模板字符串则返回字符串，两种语法要分开理解。

## 练习与验收
写一个标签只记录片段和插值类型，输入包含反斜杠、换行和对象；再将对象拼接成文本，观察转换发生时点。验收区分源码片段、运行字符串、插值值与输出编码，说明raw为何不是通用注入防护。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：matchAll：迭代匹配与游标归属](./38-matchAll与惰性结果.md) · [下一课：Unicode属性转义：字符集合与模式](./40-Unicode属性与字符类.md)

