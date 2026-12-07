---
title: "AsyncGenerator：排队请求与双向值"
description: "AsyncGenerator：排队请求与双向值的协议机制、运行例子与生命周期边界。"
track: es6
stage: 10-生成器异步与模块加载
order: 77
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-asyncgenerator-objects
---

# AsyncGenerator：排队请求与双向值

<MechanismDiagram id="es6-async-iteration-pull" title="异步遍历：拉取、等待和关闭" />

**读图：** 先选择异步迭代入口或同步适配路径，消费者等待next的结果后检查done，再处理当前项；处理完成才请求下一项。提前break或异常按协议关闭游标，必要清理也需等待。箭头表示消费节奏，不保证来源没有提前缓冲，也不等于停止已经开始的远程任务。

**标准范围：ES2018。** Node实验使用版本24；浏览器专用片段单独标注。

## 异步生成与普通async不同
前置是Generator和异步迭代。async function*返回异步生成器对象，不是最终数组的Promise；函数体按next推进，可在产出之间await。每次next返回Promise，恢复输入成为对应yield表达式的结果，产出与结束值仍不同。

异步生成器会组织推进请求，多个next可以排队，但这不表示业务工作自动并行。过多预先next会积累待处理请求，消费者仍应按需求拉取，并限制缓存与调用数量。

## 完整实验
保存 async-generator.mjs，执行：
```js
import assert from 'node:assert/strict'
async function* dialogue() {
  const input = yield 'ready'
  await Promise.resolve()
  yield input.toUpperCase()
  return 'finished'
}
const cursor = dialogue()
assert.deepEqual(await cursor.next(), { value: 'ready', done: false })
const second = cursor.next('hello')
const third = cursor.next()
assert.deepEqual(await second, { value: 'HELLO', done: false })
assert.deepEqual(await third, { value: 'finished', done: true })
console.log('asynchronous requests follow one generator state: passed')
```
预期通过。若外部只用for-await-of消费，finished不会作为列表成员出现。异步函数return数组与异步生成器逐项yield是不同接口，前者需要等全部生成，后者可以逐步交付。

## 清理与委派

把两次next提前发出，只表示消费方排队提出两个恢复请求，生成器仍沿单一逻辑执行状态推进。若每项处理有业务副作用，不要用“多个next都返回Promise”推断它们可以安全并行写同一个对象。真正并发处理需要把产出的任务交给独立工作池，并保持错误和关闭归属。

恢复输入与生产输出也需设计类型：本例第一次产出ready，随后输入hello，最终输出大写文本。普通数据流通常不需要外部next参数，过度使用双向通信会让协议难读；如果采用它，就应明确每个状态允许收到什么，非法输入由哪层拒绝。
async生成器内finally可等待异步清理，消费方提前结束应等待相应关闭。yield*可委派异步或适配来源，但传播失败与return语义仍要遵守，不能只看元素值正确。为真实文件流写包装时，还要确保没有丢失原来源关闭或取消。

它适合有限分页和数据管道，不天然具备任务持久化、重连游标或恰好一次。进程退出后暂停状态丢失，若要恢复需把业务位置显式存储。生成器对象长期被引用也可能保留请求上下文和缓冲。

## 练习验收
实现分页async生成器，每次yield一页，消费方break后等待关闭计数；再改成每次产出单条记录，比较背压粒度。验收说明游标、待处理next、结束值和外部持久进度的边界。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：for-await-of：顺序等待与提前关闭](./76-for-await-of与关闭.md) · [下一课：浏览器模块：URL、链接与执行](./78-浏览器模块加载.md)

