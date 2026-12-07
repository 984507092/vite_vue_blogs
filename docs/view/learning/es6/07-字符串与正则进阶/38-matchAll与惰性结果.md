---
title: "matchAll：迭代匹配与游标归属"
description: "matchAll：迭代匹配与游标归属的执行机制、边界与可运行实验。"
track: es6
stage: 07-字符串与正则进阶
order: 38
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/text-processing.html#sec-string.prototype.matchall
---

# matchAll：迭代匹配与游标归属

<MechanismDiagram id="es6-regexp-symbol-delegation" title="字符串匹配：Symbol委派与结果游标" />

**读图：** 先查相应Symbol入口，存在可调用方法时以对象为接收者委派；原生正则按其规则产生匹配，而自定义对象可以返回自己的结果。matchAll的返回游标继续按需推进，物化时才收集全部。属性读取和协议调用都可能执行外部代码，不能把未知对象当无副作用数据。

**标准范围：ES2020。** 实验基线为 Node.js 24，现代运行时支持不等于原始 ES2015。

## 返回迭代器而非一次性结果数组
前置是迭代器协议与正则全局状态。matchAll给出各次匹配的迭代结果，每项保留捕获组、index和groups等信息。正则参数通常需要g，它不会因为看起来能匹配多次就自动替你补标志。返回值惰性推进，展开或Array.from才会收集全部结果。

matchAll按规则创建用于匹配的内部状态，并从原正则的lastIndex开始，而不会把整个扫描的最终游标写回原对象。复用正则前仍要明确起点，否则留下的lastIndex可能让开头记录被跳过。一次返回的迭代器通常消费后不能重新从头使用。

## 完整实验
保存 matches.mjs 并运行：
```js
import assert from 'node:assert/strict'
const pattern = /(?<name>[a-z]+)=(\d+)/g
const text = 'a=1 b=22'
pattern.lastIndex = 4
const cursor = text.matchAll(pattern)
const matches = [...cursor]
assert.deepEqual(matches.map(match => [match.groups.name, match[2], match.index]), [['b', '22', 4]])
assert.equal(pattern.lastIndex, 4)
assert.equal([...cursor].length, 0)
assert.throws(() => text.matchAll(/a/), TypeError)
console.log('match iterator ownership: passed')
```
预期通过。命名捕获来自ES2018，在此作为匹配结果读取的配套语法；matchAll本身是ES2020。项目支持现代Node，不表示所有同时出现的语法都来自同一年。

## 对照exec循环
传统exec配合g会改变原正则lastIndex，错误的零长度匹配循环可能不前进。matchAll消费器按规定推进，减少手写状态错误，但仍不能让任意恶意正则变安全；灾难性回溯和超大输入仍可能阻塞线程。惰性只限制结果生成方式，不限制每次匹配的计算成本。

只要前几项时可以for-of加break，不必先展开再slice；巨大文本还需在读入层限制体积。迭代器可能保留源字符串引用，长期缓存游标也可能保留大文本，完成后应丢弃无用引用。

## 练习与验收
把协议改为key=value列表，要求保留匹配位置并报告未覆盖的非法片段。测试lastIndex为零和中间、无匹配、重复消费及空匹配。验收解释结果迭代、原游标和全量物化三种不同状态。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：replaceAll：匹配范围与替换值](./37-replaceAll与替换协议.md) · [下一课：String.raw：原始片段与插值边界](./39-String-raw与标签模板.md)

