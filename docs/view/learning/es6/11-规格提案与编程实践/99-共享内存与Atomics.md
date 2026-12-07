---
title: "共享内存：SharedArrayBuffer与原子同步"
description: "共享内存：SharedArrayBuffer与原子同步的机制模型、完整实验与适用限制。"
track: es6
stage: 11-规格提案与编程实践
order: 99
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/#sec-sharedarraybuffer-objects
---

# 共享内存：SharedArrayBuffer与原子同步

<MechanismDiagram id="es6-binary-buffer-views" title="二进制：共享存储与有界协议视图" />

**读图：** buffer保存字节，视图选择起点、长度和解释方式；多个视图可观察同一存储，subarray通常共享而复制有独立字节。解析器先验证头和预算，再以视图自己的byteOffset读取字段。协议长度不可信，不能先按声明分配无限结果；共享内存的原子同步又是另一层。

**性质与范围：ES2017相关共享内存能力。** 普通函数模型可在 Node.js 24运行，不冒充未完成提案原生支持。

## 共享字节与传递副本不同
前置是ArrayBuffer和Worker概念。SharedArrayBuffer可让执行代理访问同一底层内存，普通消息结构克隆或ArrayBuffer转移又有不同所有权。仅换成共享buffer不会让复合读改写自动安全，多个执行者可能丢更新或观察未同步状态。

Atomics为适用的整数TypedArray提供原子操作和同步约束。它不支持任意普通对象字段，也不让两条独立原子指令自动组成事务。浏览器还涉及跨源隔离等宿主要求，Node可用不证明任何网页都可创建共享内存。

## 可运行单线程语义
保存 atomic.mjs，执行：
```js
import assert from 'node:assert/strict'
const shared = new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT * 2)
const values = new Int32Array(shared)
assert.equal(Atomics.add(values, 0, 3), 0)
assert.equal(Atomics.load(values, 0), 3)
assert.equal(Atomics.compareExchange(values, 0, 3, 7), 3)
assert.equal(Atomics.load(values, 0), 7)
assert.equal(Atomics.compareExchange(values, 0, 3, 9), 7)
assert.equal(Atomics.load(values, 0), 7)
console.log('atomic operations and prior values: passed')
```
预期通过。add返回操作前值，compareExchange仅在期望匹配时替换，失败仍返回观察到的旧值。这验证API语义，不构成多线程竞态或性能验收；真正线程实验见Node Worker路线。

## 不要阻塞错误线程
Atomics.wait等阻塞接口有代理与宿主限制，浏览器主线程不能随意用阻塞等待冻结页面。waitAsync提供另一种等待形态，也需核对版本。自旋循环即使没有调用wait仍可能持续占CPU，不能作为默认锁实现。

共享内存设计要声明布局、状态值、生产消费协议和关闭信号。进程崩溃、线程异常与超时可能让锁永远不释放；需要明确恢复策略。多数业务请求用消息传递更简单，只有测量显示必要时再引入共享状态。

## 验收

复合不变量示例是余额转移：即使对两处余额分别Atomics.add，每一步原子也不保证“双方余额合计不变”在所有观察点成立，更不保证失败能回滚。多字段协议需要锁、状态机或消息事务，必须分析所有执行交错，不能把Atomics当普通对象的数据库事务。

不同执行代理的可见性由内存模型约束，日志先后也不是同步证明。用真实Worker实验应反复验证结果并控制开始屏障，测试未出现错误不等于证明所有竞态不存在。多数业务应用优先采用所有权清楚的消息传递，降低共享状态复杂度。
画两个代理对同一计数的普通读改写与Atomics.add区别，列出尚未证明的多线程保证。解释原子单步、复合事务和应用不变量为何不同。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：SIMD.js：历史提案与WebAssembly路线](./98-SIMD历史与向量化.md) · [下一课：二进制协议：长度、字节序与有界解析](./100-二进制协议与复合视图.md)

