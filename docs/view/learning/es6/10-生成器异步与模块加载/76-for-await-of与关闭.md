---
title: "for-await-of：顺序等待与提前关闭"
description: "for-await-of：顺序等待与提前关闭的协议机制、运行例子与生命周期边界。"
track: es6
stage: 10-生成器异步与模块加载
order: 76
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/ecmascript-language-statements-and-declarations.html#sec-for-in-and-for-of-statements
---

# for-await-of：顺序等待与提前关闭

<MechanismDiagram id="es6-async-iteration-pull" title="异步遍历：拉取、等待和关闭" />

**读图：** 先选择异步迭代入口或同步适配路径，消费者等待next的结果后检查done，再处理当前项；处理完成才请求下一项。提前break或异常按协议关闭游标，必要清理也需等待。箭头表示消费节奏，不保证来源没有提前缓冲，也不等于停止已经开始的远程任务。

**标准范围：ES2018。** Node实验使用版本24；浏览器专用片段单独标注。

## 语法消费一套协议
前置是异步迭代器。for-await-of先查异步迭代入口，必要时将同步iterable适配，再逐次等待迭代结果。普通for-of不等待；对同步来源的Promise元素，适配路径还会等待其值，因此二者输出时机和错误表现不同。

循环体中的await也会延后下一次推进，这是顺序消费，不自动并发处理所有项。需要并发时应另设有界队列与错误策略，不能简单删除await再任由任务积累。

## 完整清理实验
保存 async-close.mjs，执行：
```js
import assert from 'node:assert/strict'
let closed = 0
async function* values() {
  try { yield 1; yield 2; yield 3 }
  finally { closed += 1 }
}
const seen = []
for await (const value of values()) { seen.push(value); break }
assert.deepEqual(seen, [1])
assert.equal(closed, 1)
const resolved = []
for await (const value of [Promise.resolve('a'), Promise.resolve('b')]) resolved.push(value)
assert.deepEqual(resolved, ['a', 'b'])
console.log('early exit awaits the iterator close protocol: passed')
```
预期通过。break导致关闭并等待return，清理所有者是当前游标。这个结论不能泛化成任何同步生成器产出拒绝Promise都会必然执行其finally，适配和失败路径要单独检查，资源来源优先提供正确异步协议。

## 工作停止与等待停止

异步关闭也属于完成协议：循环提前结束会尝试调用return，并等待其结果，但来源自己的资源释放是否真实完成，取决于return是否正确返回了那份异步工作。若实现只调用closeAsync()却不return或await，消费者仍可能提早结束。这个脱链问题与Promise.then中遗漏return是同一个完成归属原则。

当遍历来源是同步生成器并yield一个拒绝Promise时，同步到异步适配的错误路径有特别边界，不能凭异步生成器finally测试推断全部来源都同样清理。持有文件句柄的来源最好直接暴露完整异步迭代协议，并针对读取失败、消费失败和取消分别验收。
循环break不会撤销已经启动的HTTP请求或远程写。来源应接受AbortSignal并停止后续工作，清理监听；总截止时间和单项预算也独立存在。用户取消后仍收到最后一个包，不应自动将它提交到当前新任务状态。

读取流的字节块不等于完整消息，解码和分帧应保留跨块状态。for-await-of只决定如何等待下一项，不知道SSE行、JSON对象或UTF-8字符边界。业务协议要在另一层解析。

## 验收
让来源第二次next拒绝，确认最终错误所有者；再用break和循环体throw测试关闭，记录底层signal是否被通知。解释串行消费、任务取消、远程回滚与分帧四个不同目标。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：异步迭代器：Promise结果与按需推进](./75-异步迭代器协议.md) · [下一课：AsyncGenerator：排队请求与双向值](./77-AsyncGenerator状态机.md)

