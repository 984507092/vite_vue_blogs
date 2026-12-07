---
title: "repeat：重复次数与输出预算"
description: "repeat：重复次数与输出预算的执行机制、边界与可运行实验。"
track: es6
stage: 07-字符串与正则进阶
order: 34
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/text-processing.html#sec-string.prototype.repeat
---

# repeat：重复次数与输出预算

<MechanismDiagram id="es6-text-units-and-boundaries" title="文本处理：码元、码点与字素" />

**读图：** 文本编码为UTF-16码元序列，索引和许多查找、填充方法按码元工作；字符串迭代可将合法代理对按码点产出，但多个码点仍可能组成一个显示字素。箭头是不同解释层，不表示任意截断都可逆；网络字节预算还需按实际编码另算。

**标准范围：ES2015。** 实验基线为 Node.js 24，现代运行时支持不等于原始 ES2015。

## 重复发生在结果分配之前
前置是字符串不可变性。repeat 把整个字符串重复若干次形成新字符串，旧值仍保留。它适合受控缩进、测试数据和短分隔线，不能作为无限文本生成器。重复次数会按规范转换为整数，负数与正无穷会拒绝，小数会截取整数部分；传参是文本时还可能发生数值转换。

输出长度与源长度和次数相关，结果超过引擎容量就可能抛错。业务上应在调用前制定自己的较小上限，而不是等引擎内存耗尽才失败。尤其HTTP参数来自字符串，直接传给 repeat 会把格式解析、预算和分配耦合，错误难以解释。

## 有界实现
保存 repeat.mjs，执行 `node repeat.mjs`：
```js
import assert from 'node:assert/strict'
function indent(level) {
  if (!Number.isSafeInteger(level) || level < 0 || level > 20) {
    throw new RangeError('level must be an integer from 0 to 20')
  }
  return '  '.repeat(level)
}
assert.equal(indent(2), '    ')
assert.equal('ab'.repeat(2.9), 'abab')
assert.equal('x'.repeat(0), '')
assert.throws(() => indent('2'), RangeError)
assert.throws(() => 'x'.repeat(-1), RangeError)
console.log('bounded indentation: passed')
```
预期通过。包装函数拒绝文本和小数，与原始API宽松转换不同，是明确的业务契约。不要把API允许小数截断当成分页、缩进或批量数量可以随意接受小数的理由。

## 字符、码元与字节
'中'.repeat(2) 的 String.length 是二，UTF-8字节数通常是六；emoji又可能占两个UTF-16码元。分配前用码元上限限制字符串规模，传输前仍需按字节计算正文。视觉上重复一个emoji也不保证获得同样数量的字素，因为组合符号的排列可能产生新的显示效果。

构造大量测试输入时应标注单位，区分预期失败是业务上限、序列化上限还是运行时容量。对外接口不能暴露未经约束的重复次数；把工作写进 async 函数也不会让同步大分配转到后台。

## 验收
增加一个自定义前缀参数，检查前缀最长多少码元、重复后最多多少字节，避免先生成巨大结果再校验。测试零、最大值、超界、小数、NaN和字符串。能说明API转换规则与自己的输入契约为何不同，才算完成。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：字符串查找：包含、前缀和后缀](./33-字符串查找与位置.md) · [下一课：填充字符串：目标长度与截断](./35-padStart与padEnd.md)

