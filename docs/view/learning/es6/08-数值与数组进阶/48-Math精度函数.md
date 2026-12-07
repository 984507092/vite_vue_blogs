---
title: "Math精度函数：稳定表达与域限制"
description: "Math精度函数：稳定表达与域限制的执行机制、边界与可运行实验。"
track: es6
stage: 08-数值与数组进阶
order: 48
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-math-object
---

# Math精度函数：稳定表达与域限制

**标准范围：ES2015。** 运行命令均使用 Node.js 24，代码独立保存为 .mjs。

## 等价数学式不一定数值等价
前置是浮点误差。ES2015增加log1p、expm1、hypot、cbrt等能力，为常见计算提供更合适入口。log1p(x)计算ln(1+x)，expm1(x)计算exp(x)-1；当x很接近零时，直接先加一或减一可能丢失有效信息，专用函数可以改善相应数值表现。

hypot计算平方和开方，并考虑避免某些中间上溢或下溢；cbrt支持负数实立方根。它们仍返回Number近似结果，不是任意精度库。数学定义域、输入类型转换和特殊值规则仍需理解。

## 完整实验
保存 stable-math.mjs，执行：
```js
import assert from 'node:assert/strict'
assert.equal(Math.log(1 + 1e-16), 0)
assert.ok(Math.log1p(1e-16) > 0)
assert.equal(Math.hypot(3, 4), 5)
assert.ok(Number.isFinite(Math.hypot(1e200, 1e200)))
assert.equal(Math.sqrt(1e200 ** 2 + 1e200 ** 2), Infinity)
assert.equal(Math.cbrt(-8), -2)
assert.equal(Number.isNaN(Math.log1p(-2)), true)
console.log('stable expression and domain: passed')
```
预期通过。hypot例子展示中间平方溢出不代表最终量级必然不可表示；log1p例子展示先算1+x时可能已经把小差异吞掉。调用Math并不会为业务返回异常，某些非法数学域产生NaN，调用者要检查。

## 选择与排查

| 计算需求 | 直接表达的风险 | 更贴近意图的入口 |
| --- | --- | --- |
| 接近零的ln(1+x) | 先相加可能丢掉x | Math.log1p |
| 接近零的exp(x)-1 | 两个相近值相减损失有效位 | Math.expm1 |
| 多维距离 | 中间平方可能溢出 | Math.hypot |
| 负数实立方根 | 非整数幂可能得到NaN | Math.cbrt |

比较时还要确认输入量纲一致。米与毫米混合使用即便浮点计算完全符合标准，也会得到业务错误；数值稳定性只能解决算法表达中的一部分问题，不替代单位验证。
几何距离可优先用hypot表达意图，接近零的复利或对数模型应考虑log1p/expm1。指数运算符属于ES2016，不能把本例所有语法都归为ES2015；负底数与幂的优先级也需用括号明确。

财务、密码与概率模型有各自精度要求。专用函数改善常见表达不等于保证统计模型有效；数据单位、有效范围及误差预算仍是应用责任。对外输入先校验有限范围，避免无意接受字符串、NaN或Infinity一路传播。

## 练习验收
用hypot实现二维距离，拒绝非有限坐标；对小量分别比较朴素公式与专用函数。测试零、负域、巨大数和文本输入，验收说明改进发生在哪个中间步骤，而不笼统说Math“消除了浮点误差”。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：EPSILON：绝对误差与相对误差](./47-EPSILON与误差尺度.md) · [下一课：Math整数操作：截断、符号和32位规则](./49-Math整数与位运算.md)

