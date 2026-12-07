---
title: "Generator：暂停、恢复和双向传值"
description: "逐步驱动生成器，观察暂停、恢复、双向传值和提前结束的清理行为。"
track: javascript
stage: 02-作用域与对象
order: 29
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/function*
---

# Generator：暂停、恢复和双向传值

<MechanismDiagram id="javascript-iterator-generator-resume" title="迭代协议：消费方驱动暂停与恢复" />

**读图：** 左列是消费方的一次次 next 调用，右列是 Generator 保存的暂停状态。首次 next 开始执行函数体，到 yield 才交还结果；后续 next 的参数进入上一个 yield 表达式，函数继续向下执行。done 为 true 表示迭代结束，不能把生成器当作自动并行任务。for...of 在适用的提前退出场景会尝试 IteratorClose；资源释放仍取决于迭代器是否实现关闭协议，不能只丢弃引用。

普通函数调用一次运行到返回，Generator可以在yield暂停并稍后继续。前置是迭代器；本课解释执行时机、next传值和清理，不把Generator当自动并发或后台线程。

## 调用不等于执行函数体

调用function*得到生成器对象，通常到第一次next才开始执行；yield产出值并暂停，next恢复到下一段。next的参数成为上次yield表达式的结果，第一次next参数没有对应暂停点。return结束，throw向暂停位置注入异常。

生成器对象通常同时可迭代和迭代器，自身状态消费一次；再次for...of不会自动重置。需要新序列就重新调用生成器函数。yield*委托另一个可迭代对象，但错误与返回值传播也有规则，先理解基础再组合。

## 完整实验

保存generator.mjs，运行node generator.mjs：

```js
function* conversation() {
  try {
    const name = yield '请输入名字';
    yield `你好，${name}`;
    return '完成';
  } finally { console.log('清理'); }
}
const iterator = conversation();
console.log(iterator.next());
console.log(iterator.next('鹤鸣'));
console.log(iterator.next());
function* numbers() { yield 1; yield 2; }
console.log([...numbers()]);
```

预期先提示，随后问候，最后清理与done true的完成值；展开numbers得到一二。生成器最终return值通常不会作为for...of普通元素输出，要区分yield与return。

## 资源清理与异常

try/finally可在提前return、异常或消费者关闭时清理资源，但不要依赖对象被GC自动完成必要关闭。消费者若丢弃未完成迭代器，资源可能仍未释放；明确所有权与生命周期。迭代器协议与宿主文件API结合时尤其重要。

Generator可以表达状态机、遍历和惰性管道；它并不自动安排异步任务。yield一个Promise只产生该对象，除非有执行器等待并next回传。async/await与异步生成器另有语言机制，不要把早期协程示例当现代默认用法。

## 复杂度与可读性

简单数组转换不必都改生成器，惰性优势在大序列或早停；多层yield与双向输入也可能难维护。给每个阶段明确输入输出，测试暂停点和异常路径，而非只看最终数组。

异步生成器适合流式数据，for await逐项等待；取消与背压仍需设计。同步生成器中的长计算会阻塞当前线程，暂停点只有显式yield，不是系统自动抢占。

## 双向传值与控制

yield表达式先向消费者给值，恢复时得到next传入内容；第一次next没有前一yield，参数不会成为函数初始参数。throw与return可改变暂停点控制流，try/finally负责清理。理解这些比背生成器语法更有用。

yield*委托子迭代器时，还涉及返回值与异常传播，组合前写清每层契约。复杂控制流可能难读，普通循环足够时不必强用Generator。

## 异步与资源

async generator可逐步产网络数据，但暂停不代表自动关闭资源。消费者提前退出、错误和取消都测试，避免流和连接长期保留。同步生成器的重计算仍在当前线程，只有显式yield处才交回控制。


## 状态机与可维护性

Generator适合顺序过程可暂停，但复杂双向传值可能让控制权难追。每次yield的输入输出写清，消费者与生产者形成协议；若只需数组map，普通函数更直接。

异步生成器每项等待不等于限制全局并发，取消也需底层支持。网络流、文件和timer在finally释放，不能依赖GC替消费者完成协议。


## 提前停止时执行清理

Generator 中可用 try/finally 表达生产者清理；for...of 提前 break 会尝试关闭迭代器，从而进入已开始执行的生成器 finally。手动调用 return 也可请求结束，但尚未开始运行的函数体，与已经暂停在 yield 的状态不能混为一谈。

如果生成器包装了资源，消费者不能只停止调用 next 就假定立即释放，应使用可解释的关闭协议。yield 返回的是暂停点，不是后台线程；一个没有被 next 驱动的生成器不会自动前进。异步生成器则在协议外再加入 Promise 等待，需要另外分析错误与取消。

## 练习与验收

写带finally的行序列，消费两项后break，确认清理；测试next传值和return结果。验收解释函数调用、第一次next、yield与结束的时机，不宣称Generator天然多线程。

核验日2026-12-04。[官方参考](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/function*) · [阶段](./index) · [路线](../index)。

[上一课：迭代器：Iterable与逐步消费](./28-迭代器协议.md) · [下一课：ESM：静态导入、实时绑定和模块边界](../03-模块与异步/30-ESM模块.md)

