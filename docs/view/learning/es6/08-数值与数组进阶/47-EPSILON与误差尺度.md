---
title: "EPSILON：绝对误差与相对误差"
description: "EPSILON：绝对误差与相对误差的执行机制、边界与可运行实验。"
track: es6
stage: 08-数值与数组进阶
order: 47
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-number.epsilon
---

# EPSILON：绝对误差与相对误差

<MechanismDiagram id="es6-number-input-calculation" title="数值：格式、表示与计算后再检查" />

**读图：** 文本先按协议验证，再选择Number或BigInt等表示；Number需要区分有限性、整数性和安全范围，近似计算另设容差。运算后重新检查，因为安全的两个输入相乘也可能超界。输出格式化与线上字符串契约是最后一层，不能修复已经丢失的原始精度。

**标准范围：ES2015。** 运行命令均使用 Node.js 24，代码独立保存为 .mjs。

## 一个常量不能覆盖所有尺度
前置是IEEE754。Number.EPSILON表示一附近下一个可表示数与一之间的差，不是所有计算允许的统一误差。数值越大，相邻可表示数的绝对间距一般越大；在很小尺度，固定大容差又可能把本不相等的值判成相同。误差策略必须结合单位和任务。

工程比较常同时有绝对容差与相对容差：接近零时由绝对容差提供下限，数量级较大时按相对比例放宽。这个策略适合测量和近似计算，不适合替代金额的精确单位与舍入规则。

## 可运行比较器
保存 tolerance.mjs，执行：
```js
import assert from 'node:assert/strict'
function close(left, right, { absolute = 1e-12, relative = 1e-12 } = {}) {
  if (!Number.isFinite(left) || !Number.isFinite(right)) return left === right
  return Math.abs(left - right) <= Math.max(absolute, relative * Math.max(Math.abs(left), Math.abs(right)))
}
assert.equal(0.1 + 0.2 === 0.3, false)
assert.equal(close(0.1 + 0.2, 0.3), true)
assert.equal(close(1e9, 1e9 + 0.0001), true)
assert.equal(close(0, 1e-6), false)
console.log('tolerance follows a declared scale: passed')
```
预期通过。容差参数是本实验声明的策略，不是标准推荐的万能数。接收不可信配置时还应校验容差非负且有限，避免传Infinity令任何两数都相等。

## 错误的修补方式
给每次计算加EPSILON可能改变原本正确结果，toFixed只是格式化字符串，既不能回滚中间误差，也不定义金融舍入政策。对于精确分值，先解析十进制文本为整数，再限制乘加范围。数据在源端已经被浮点舍入时，后面比较器也无法还原其真实十进制原文。

误差还可能来自算法不稳定、累计顺序和抵消，而不只有输入零点一。大量求和可考虑补偿算法或更合适数学方法，并用参考数据对比；不能因为一个小例子通过就断言任意数值任务正确。

## 练习与验收
给摄氏温度与纳米长度各定义容差及单位，比较接近零和大数的案例。再说明为什么库存金额不使用这个函数。验收报告必须包含尺度、允许误差和拒绝输入，不只贴一个EPSILON表达式。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：数值判定：NaN、无穷、整数和负零](./46-数值判定与负零.md) · [下一课：Math精度函数：稳定表达与域限制](./48-Math精度函数.md)

