---
title: "flat与flatMap：展开深度和映射基数"
description: "flat与flatMap：展开深度和映射基数的执行机制、边界与可运行实验。"
track: es6
stage: 08-数值与数组进阶
order: 54
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/indexed-collections.html#sec-array.prototype.flat
---

# flat与flatMap：展开深度和映射基数

<MechanismDiagram id="es6-array-lazy-materialization" title="数据管道：按需推进与全量物化" />

**读图：** 来源经过filter和map时可以逐项计算，take按消费数量请求下一项；没有命中时，少量输出也可能扫描很多输入。最后Array.from或展开会把所有产出装入结果数组，需要单独限制规模。提前结束沿游标链关闭来源，不表示底层外部副作用回滚。

**标准范围：ES2019。** 运行命令均使用 Node.js 24，代码独立保存为 .mjs。

## 一层展开与递归深度
前置是map、浅复制和空槽。flat按指定深度展开嵌套数组，flatMap先映射再展开一层，常用于一条输入产生零条、一条或多条输出。它们创建新外层数组，但不会递归克隆对象；普通对象和Set也不会因可迭代就被flat自动展开。

默认深度是一，Infinity表示尽可能展开数组嵌套，不代表面对任意循环结构都会安全终止。外部嵌套数据应在解析时限制深度与节点数，避免一个简短API调用隐藏巨量遍历和分配。

## 完整实验
保存 flat.mjs，运行：
```js
import assert from 'node:assert/strict'
assert.deepEqual([1, [2, [3]]].flat(), [1, 2, [3]])
assert.deepEqual([1, [2, [3]]].flat(2), [1, 2, 3])
const words = ['a b', '', 'c']
assert.deepEqual(words.flatMap(text => text ? text.split(' ') : []), ['a', 'b', 'c'])
assert.deepEqual([new Set([1, 2])].flat(), [new Set([1, 2])])
assert.deepEqual([, [1, , 2]].flat(), [1, 2])
console.log('flattening has a declared depth: passed')
```
预期通过。flat会跳过其正在展开层级中的空槽，结果不一定保留原始位置关系；如果缺失单元有意义，应先转成显式标记再处理。flatMap映射函数返回空数组可以删除一项，返回两项可以扩展，但基数变化要在接口说明。

## 与异步处理不同
async映射返回Promise对象，flatMap不会等待它或展平Promise的最终数组。需要异步工作时先使用Promise组合或异步迭代，并有并发与错误策略。这里的flat只处理数组结构，不提供“自动处理一切嵌套”的采用协议。

映射回调可能产生副作用，后续出错不会回滚前面的外部写。数据转换尽量保持纯函数，提交在成功构造完结果后进行。对巨大列表要预估扩展倍数和结果预算，不能只限制输入条数。

## 练习验收
把订单转为发货行，每单可拆多行，定义空订单、缺字段与最大拆分数量。测试深度一与深度二差异及对象引用共享。验收同时报告输出基数、展开层级、位置损失与异步不等待的边界。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：copyWithin：原地覆盖和重叠区间](./53-copyWithin与重叠复制.md) · [下一课：复制式数组方法：排序、反转和替换](./55-不可变数组方法.md)

