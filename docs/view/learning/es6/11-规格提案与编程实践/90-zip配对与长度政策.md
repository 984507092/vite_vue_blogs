---
title: "zip：位置配对、长度政策与关闭"
description: "zip：位置配对、长度政策与关闭的机制模型、完整实验与适用限制。"
track: es6
stage: 11-规格提案与编程实践
order: 90
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/#sec-iteration
---

# zip：位置配对、长度政策与关闭

**性质与范围：函数模式与ES迭代协议。** 普通函数模型可在 Node.js 24运行，不冒充未完成提案原生支持。

## 配对前先确定停止条件
前置是iterable和生成器。zip把多个来源按位置配对，常见政策有到最短结束、长度不等时报错或用默认值补齐。不存在所有业务唯一正确选择，订单与价格如果必须一一对应，最短截断会静默丢记录；展示对照表则可能允许缺列。

本课实现两个有限iterable的最短版本，并在结束时关闭两端。它不按业务ID联结，输入排序不同就会错误配对，数据库join和按ID Map才表达另一种关系。

## 完整实现
保存 zip.mjs，执行：
```js
import assert from 'node:assert/strict'
function* zip(left, right) {
  const a = left[Symbol.iterator]()
  const b = right[Symbol.iterator]()
  try {
    while (true) {
      const x = a.next()
      const y = b.next()
      if (x.done || y.done) return
      yield [x.value, y.value]
    }
  } finally {
    a.return?.()
    b.return?.()
  }
}
assert.deepEqual([...zip(['a', 'b'], [1])], [['a', 1]])
assert.deepEqual([...zip([], [1])], [])
console.log('zip uses the declared shortest policy: passed')
```
预期通过。为了知道某端已结束，该算法可能已经向另一端多推进一次；有昂贵副作用的来源应意识到这个行为，不能宣称完全零多读。return的异常也可能影响最终完成，需要按资源要求设计。

## 位置不是身份

| 长度策略 | 一端先完成时 | 适用示例 |
| --- | --- | --- |
| 最短截断 | 返回已配对项 | 允许只显示共同部分的对照 |
| 严格等长 | 明确报错 | 必须逐条对应的导入协议 |
| 缺项补齐 | 产出显式缺失标记 | 不同长度的展示表格 |

表格中的三种政策必须在函数契约中选定，而不是调用方后来从结果长度猜测。无论哪种，都不等于按业务键join。
把两个独立请求返回的数组直接zip，若服务端排序、过滤或分页不同，就可能关联错用户。先验证长度与标识，或用稳定ID建立映射。函数式工具只组合结构，不理解授权、实体关系或缺失记录。

无限来源可以与有限来源配对，但每次next仍须及时返回；同步生成器无法中断一个阻塞next。异步来源要用异步zip并等待双方，另设并发、取消和错误关闭策略。

## 验收
实现严格等长版本，长度不一致明确失败，测试早break、来源throw和关闭次数。说明配对政策、可能额外推进与按ID关联的区别。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：函数组合：方向、类型与错误传播](./89-函数组合.md) · [下一课：惰性管道：按需消费与资源归属](./91-惰性数据管道.md)

