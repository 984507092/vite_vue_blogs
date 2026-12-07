---
title: "copyWithin：原地覆盖和重叠区间"
description: "copyWithin：原地覆盖和重叠区间的执行机制、边界与可运行实验。"
track: es6
stage: 08-数值与数组进阶
order: 53
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/indexed-collections.html#sec-array.prototype.copywithin
---

# copyWithin：原地覆盖和重叠区间

<MechanismDiagram id="es6-array-holes-observation" title="数组空槽：属性缺失如何影响消费" />

**读图：** 左侧先判断某索引是否存在；存在时读取值，缺失时某些方法跳过回调，迭代器则按位置读出undefined。展开构造新数组会把这些读到的值写成实际索引，所以之后的map次数可能改变。图比较观察策略，不把全部数组方法归为同一种行为。

**标准范围：ES2015。** 运行命令均使用 Node.js 24，代码独立保存为 .mjs。

## 移动位置，不增加长度
前置是数组索引与可变性。copyWithin把数组内部一段浅复制到另一个位置，原地修改并返回同一个对象。end不包含在来源区间内，负索引相对长度归一化；有效长度由来源、目标剩余空间共同限制。它不是在目标处插入新元素，也不改变数组长度。

来源与目标重叠时，算法选择方向避免刚写入的数据破坏尚需读取的原值，不能用天真的从左到右赋值循环推导全部结果。对象元素仍只是引用复制，可能产生多个位置指向同一个对象。

## 完整实验
保存 within.mjs，执行：
```js
import assert from 'node:assert/strict'
const values = [1, 2, 3, 4, 5]
assert.equal(values.copyWithin(1, 0, 3), values)
assert.deepEqual(values, [1, 1, 2, 3, 5])
assert.deepEqual([1, 2, 3, 4].copyWithin(0, -2), [3, 4, 3, 4])
const sparse = [, 'a', 'b']
sparse.copyWithin(1, 0, 1)
assert.equal(1 in sparse, false)
console.log('overlap and absent properties: passed')
```
预期通过。空槽来源会使相应目标属性缺失，而不总是写一个undefined；这说明copyWithin与把展开结果逐项赋值不完全相同。处理稀疏数组要验证存在性，而非只看控制台打印。

## 场景与限制
二进制或有限缓存区域可用内部复制表达移位，普通业务列表重排常用更清楚的splice或新数组方案。共享数组在原地变化后，其他持有者会立即看到内容改变；React状态等需要快照的接口不应直接调用它污染旧版本。

边界参数的宽松转换不等于业务允许任意输入。网络下标应先校验整数与范围，不依赖负数归一化容错。数组上的getter或Proxy还能使读写执行代码，一次覆盖不保证对任意对象是无副作用事务。

## 练习与验收
手工实现一个只处理稠密数组的有界内部复制，覆盖向前和向后重叠，并与标准结果对照。说明为何该实现不宣称兼容访问器、稀疏属性和全部类数组。验收给出原地身份、长度不变和对象引用共享证据。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：keys、values与entries：游标而非快照](./52-数组迭代视图.md) · [下一课：flat与flatMap：展开深度和映射基数](./54-flat与flatMap.md)

