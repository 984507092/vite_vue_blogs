---
title: "SIMD.js：历史提案与WebAssembly路线"
description: "SIMD.js：历史提案与WebAssembly路线的机制模型、完整实验与适用限制。"
track: es6
stage: 11-规格提案与编程实践
order: 98
date: 2026-12-07
sources:
  - https://github.com/tc39/ecmascript_simd
---

# SIMD.js：历史提案与WebAssembly路线

<MechanismDiagram id="es6-binary-buffer-views" title="二进制：共享存储与有界协议视图" />

**读图：** buffer保存字节，视图选择起点、长度和解释方式；多个视图可观察同一存储，subarray通常共享而复制有独立字节。解析器先验证头和预算，再以视图自己的byteOffset读取字段。协议长度不可信，不能先按声明分配无限结果；共享内存的原子同步又是另一层。

**性质与范围：历史提案已停止活跃推进。** 普通函数模型可在 Node.js 24运行，不冒充未完成提案原生支持。

## 参考书中有，不等于现在能调用
前置是TypedArray和数值表示。SIMD意为一条指令处理多个数据通道的思想，适合某些图像、音频和数值计算。旧SIMD.js提案曾提供向量类型与通道操作，但官方仓库说明已移出TC39活跃开发及原Stage3，不再由浏览器继续按该JavaScript API推进，相关Web能力转向WebAssembly SIMD路线。

因此不能让读者直接运行SIMD.Float32x4并期待现代Node存在，也不应安装历史polyfill就宣称获得原生向量加速。polyfill可以模拟部分数学结果，却不能保证机器指令、值语义或性能。

## 可运行标量对照
保存 simd-history.mjs，执行：
```js
import assert from 'node:assert/strict'
assert.equal(typeof globalThis.SIMD, 'undefined')
function addChannels(left, right) {
  if (left.length !== 4 || right.length !== 4) throw new RangeError('four channels required')
  return Float32Array.from(left, (value, index) => Math.fround(value + right[index]))
}
assert.deepEqual([...addChannels([1, 2, 3, 4], [10, 20, 30, 40])], [11, 22, 33, 44])
console.log('scalar channel model, not a SIMD speed claim: passed')
```
这个循环是JavaScript标量模型，显式使用float32舍入来说明通道数据，并未生成或验证WebAssembly指令。运行通过只证明结果，不证明SIMD执行。

## 现代实现需要什么
WebAssembly SIMD使用其指令与类型体系，通常由C/C++/Rust等编译工具或Wasm模块生成；JS可通过线性内存和接口传数据。编译支持、目标CPU、浏览器/Wasm能力以及数据搬运成本都影响收益，不能用“支持SIMD”推出所有算法更快。

真正向量化还需算法适配、内存布局、对齐与尾部元素处理。输入不是四的倍数时怎么办、溢出或NaN如何传播、Float32与Number误差是否可接受，都应写测试。参考旧API可用于理解历史术语，不作为新项目依赖推荐。

## 验收

向量化收益还取决于数据驻留位置。为每四个数从JS复制到Wasm、调用一次再复制回来，边界成本可能超过运算本身；批量处理和合适内存布局更重要。测试性能要与同等精度、相同输入输出和相同工作量比较，不能用历史polyfill与优化原生代码直接排榜。

旧书中的通道比较、位运算和数据类型转换可当概念目录，但不应逐个伪造不存在的现代SIMD全局API。需要学习真正Wasm指令时，应另建可编译模块、运行能力检测和参考结果，本节只给历史状态及有限数学模型。
用标量模型计算通道平均值，处理不足一组的尾部，记录float32和Number差异。明确区分数学等价、原生SIMD、Wasm模块实跑与性能量测；本课没有冒称完成后三项。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：提案状态：阶段、工具支持与版本证据](./97-提案状态与历史语法.md) · [下一课：共享内存：SharedArrayBuffer与原子同步](./99-共享内存与Atomics.md)

