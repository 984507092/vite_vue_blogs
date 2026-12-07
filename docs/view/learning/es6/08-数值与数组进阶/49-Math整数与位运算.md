---
title: "Math整数操作：截断、符号和32位规则"
description: "Math整数操作：截断、符号和32位规则的执行机制、边界与可运行实验。"
track: es6
stage: 08-数值与数组进阶
order: 49
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-math-object
---

# Math整数操作：截断、符号和32位规则

<MechanismDiagram id="es6-binary-buffer-views" title="二进制：共享存储与有界协议视图" />

**读图：** buffer保存字节，视图选择起点、长度和解释方式；多个视图可观察同一存储，subarray通常共享而复制有独立字节。解析器先验证头和预算，再以视图自己的byteOffset读取字段。协议长度不可信，不能先按声明分配无限结果；共享内存的原子同步又是另一层。

**标准范围：ES2015。** 运行命令均使用 Node.js 24，代码独立保存为 .mjs。

## Number与32位整数是不同层
前置是数值转换。Math.trunc去掉小数部分，Math.sign报告符号，clz32统计无符号32位表示的前导零，imul执行32位整数乘法。虽然都接收Number，它们的目标域不同，不能把imul当成普通乘法更精确的版本。

普通位运算也会发生32位转换。大整数若超过32位，位操作可能抹掉高位；库存金额和数据库ID不该为“快速取整”套上双按位非。清楚表达业务整数需求比追逐旧技巧重要，现代引擎优化不能作为改变语义的理由。

## 完整实验
保存 int-math.mjs，执行：
```js
import assert from 'node:assert/strict'
assert.equal(Math.trunc(-1.9), -1)
assert.equal(Math.floor(-1.9), -2)
assert.equal(Object.is(Math.sign(-0), -0), true)
assert.equal(Math.clz32(1), 31)
assert.equal(Math.clz32(0), 32)
assert.equal(Math.imul(0xffffffff, 5), -5)
assert.equal((2 ** 32 + 1) | 0, 1)
console.log('32-bit conversion is deliberate truncation: passed')
```
预期通过。负数截断向零，floor向负无穷取整；两者在正数上常一样，只有负例才揭示差异。imul结果按32位有符号整数解释，溢出是该操作规则，不是普通Number乘法错误。

## fround与显示
Math.fround把数值舍入到最近的单精度浮点表示，再以Number返回；它不是格式化几位小数。图形、二进制协议或与Float32Array对照时有价值，但不会让金额变准确。标准里的“整数”“单精度”和“安全整数”各有定义，不能互相替换。

bitmask适合有限标志位，先定义每一位和允许范围；超过31号有符号位置要谨慎解释。使用BigInt位运算则是另一套无限符号扩展规则，不能混合Number并期待隐式转换。

## 练习与验收
实现有四个标志位的权限状态编码，输入必须来自允许集合，再验证增删与读取。另实现金额整数校验，说明为什么不使用位运算截断。验收同时给正常值、负数、超过32位与负零结果。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：Math精度函数：稳定表达与域限制](./48-Math精度函数.md) · [下一课：BigInt：大整数与线上字符串协议](./50-BigInt与传输边界.md)

