---
title: "填充字符串：目标长度与截断"
description: "填充字符串：目标长度与截断的执行机制、边界与可运行实验。"
track: es6
stage: 07-字符串与正则进阶
order: 35
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/text-processing.html#sec-string.prototype.padstart
---

# 填充字符串：目标长度与截断

<MechanismDiagram id="es6-text-units-and-boundaries" title="文本处理：码元、码点与字素" />

**读图：** 文本编码为UTF-16码元序列，索引和许多查找、填充方法按码元工作；字符串迭代可将合法代理对按码点产出，但多个码点仍可能组成一个显示字素。箭头是不同解释层，不表示任意截断都可逆；网络字节预算还需按实际编码另算。

**标准范围：ES2017。** 实验基线为 Node.js 24，现代运行时支持不等于原始 ES2015。

## 目标长度不是新增数量
前置是字符串码元。padStart 与 padEnd 将结果补到目标长度，分别补在前后；如果源串已经足够长，直接保留其内容，不会自动截短。填充文本会重复，最后一次只取需要的部分。目标长度按UTF-16码元计数，因此它是文本布局小工具，不是按像素或终端列宽对齐工具。

常用例子是两位序号和日期片段。日期本身的时区与合法性应先处理，padStart只补零；金额也应先得到正确数值，再格式化。对超大目标长度同样要设置业务预算，不能让用户决定任意分配规模。

## 完整实验
保存 pad.mjs 并运行：
```js
import assert from 'node:assert/strict'
assert.equal('7'.padStart(3, '0'), '007')
assert.equal('id'.padEnd(7, 'ab'), 'idababa')
assert.equal('long'.padStart(2, '0'), 'long')
assert.equal('x'.padStart(4, ''), 'x')
const broken = 'x'.padStart(2, '😀')
assert.equal(broken.length, 2)
assert.equal(broken.charCodeAt(0), 0xd83d)
console.log('target length and truncation: passed')
```
预期通过。最后一个例子只需要一个码元，于是emoji代理对被截成一半。这不是Node显示异常，而是该API的长度单位和截断规则共同决定。若展示文本必须保持字素，应选字素切分与显示宽度策略，不能直接使用此函数填emoji。

## 对齐与标识生成的边界
补零不会生成唯一ID。将递增数补到六位，超过六位仍会变长，不会报错；若字段协议要求严格六位，应先校验范围。更不能截取末尾六位来“修正”，那会引入碰撞。日志排序还需确认所有记录单位和字母表一致，文本顺序不天然等于业务顺序。

默认填充是普通空格，不是所有Unicode空白。HTML折叠空格、比例字体和中英文宽度都会让视觉对齐不同。表格布局通常应交给CSS，而不是根据字符串长度补空格。

## 练习验收
实现一个有限序号格式化器，只接受零到九百九十九的整数，输出严格三位文本。测试零、边界、负数、超界与已有长串，并解释为何不应该在超界时静默截断。观察emoji截断，给出适用与不适用场景。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：repeat：重复次数与输出预算](./34-repeat重复与预算.md) · [下一课：边缘空白：清理规则与原文保留](./36-trimStart与trimEnd.md)

