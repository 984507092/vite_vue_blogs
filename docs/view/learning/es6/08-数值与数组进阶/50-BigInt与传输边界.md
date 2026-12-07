---
title: "BigInt：大整数与线上字符串协议"
description: "BigInt：大整数与线上字符串协议的执行机制、边界与可运行实验。"
track: es6
stage: 08-数值与数组进阶
order: 50
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-bigint-objects
---

# BigInt：大整数与线上字符串协议

<MechanismDiagram id="es6-number-input-calculation" title="数值：格式、表示与计算后再检查" />

**读图：** 文本先按协议验证，再选择Number或BigInt等表示；Number需要区分有限性、整数性和安全范围，近似计算另设容差。运算后重新检查，因为安全的两个输入相乘也可能超界。输出格式化与线上字符串契约是最后一层，不能修复已经丢失的原始精度。

**标准范围：ES2020。** 运行命令均使用 Node.js 24，代码独立保存为 .mjs。

## 从正确输入进入大整数
前置是安全整数。BigInt表示任意精度整数，但资源仍有限；它不表示十进制小数，也不能让已经舍入的Number恢复原始数字。超大ID或余额应从文本直接解析，而不是先Number再BigInt。数值字面量后缀n是另一种类型，不是给Number添加精度选项。

算术一般不能混用Number与BigInt，除法截去小数部分，负数余数规则也需按语言处理。比较可能允许不同类型，但宽松比较不适合公共输入校验。明确转换策略，尤其不要将不安全BigInt无条件转回Number。

## 完整实验
保存 bigint.mjs，执行：
```js
import assert from 'node:assert/strict'
const exact = BigInt('9007199254740993')
assert.equal(exact - 1n, 9007199254740992n)
assert.equal(BigInt(Number('9007199254740993')), 9007199254740992n)
assert.equal(5n / 2n, 2n)
assert.throws(() => exact + 1, TypeError)
assert.throws(() => JSON.stringify({ id: exact }), TypeError)
const wire = JSON.stringify({ id: exact.toString() })
assert.equal(BigInt(JSON.parse(wire).id), exact)
console.log('large integer wire contract: passed')
```
预期通过。JSON默认不支持BigInt，线上协议用受约束十进制字符串可保留值。恢复前还要校验长度、符号和格式，不应对任意巨大文本无限分配；“任意精度”是表示能力，不是无限预算。

## 金额与标识的不同政策
标识符可能有前导零或固定宽度，用BigInt会丢失这些文本信息；此时保留字符串更合适。金额定点方案可用BigInt表示最小单位，但必须说明货币小数位、舍入和分摊。BigInt除法不会替你决定多出一分钱归谁。

加密相关大整数运算还涉及常数时间等要求，普通BigInt运算不应被宣传为安全密码实现。工具和数据类型选择来自实际协议，不因“大”就自动适合全部安全场景。

## 练习与验收
为线上大整数定义只接受非负无前导零、最多四十位的解析器；测试直接字符串、已舍入Number、JSON往返与除不尽。验收说明数值精确、格式保留、资源预算及业务舍入是四个不同保证。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：Math整数操作：截断、符号和32位规则](./49-Math整数与位运算.md) · [下一课：数组空槽：不存在的索引与undefined](./51-数组空槽与缺失值.md)

