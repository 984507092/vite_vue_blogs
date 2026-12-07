---
title: never 与穷尽检查
description: 学习never 与穷尽检查的静态规则、真实运行边界和可重复实验。
---

# never 与穷尽检查

<MechanismDiagram id="typescript-control-flow-narrowing" title="类型收窄：沿可达分支保存事实" />

**读图：** 左列是运行时代码做出的检查，右列是检查器据此缩小当前位置可能的值集合。分支返回后，不可达的成员会被排除；判别字段能保留载荷与状态之间的关联。用户写的类型谓词可能被检查器信任，因此谓词实现错误会制造虚假的证据。可变对象在回调或异步间隙可能改变，收窄不是给外部系统加锁；需要稳定事实时显式保存经过验证的值。

never 表示不可能出现的值类型，例如总是抛错的函数返回，或联合分支被全部排除后剩余的类型。它不是 undefined，也不是任何函数都能随意返回的空值。利用 never 可以让状态新增时暴露遗漏处理。

```ts
type State = { kind: 'ready'; value: string } | { kind: 'failed'; message: string }
function assertNever(value: never): never {
  throw new Error('Unexpected value: ' + JSON.stringify(value))
}
function render(state: State): string {
  switch (state.kind) {
    case 'ready': return state.value
    case 'failed': return state.message
    default: return assertNever(state)
  }
}
console.log(render({ kind: 'ready', value: 'ok' }))
```

新增 loading 分支而没处理时，default 中 state 不再是 never，类型检查会失败。这让枚举式业务状态能在重构时得到提醒。若输入来自未知 JSON，仍需解析，不能指望静态“不可达”阻止恶意值。

## 类型运算中的 never

过滤联合时条件类型可以把不需要分支变成 never，联合中 never 会消失。冲突交叉也可能产生 never，通常提示建模矛盾。遇到属性突然变成 never，应沿类型输入查冲突与分配条件，不直接断言成目标类型。

## 与 void 比较

void 表示调用者不依赖返回值，函数可以正常结束；never 表示无法正常返回。无限循环函数理论上可以返回 never，但真实系统还要避免阻塞事件循环，不因类型成立就认为实现合理。

练习：为支付状态增加新分支，看穷尽检查是否在全部渲染函数生效。验收解释 never 在控制流、联合过滤和冲突中的不同来源，并给未知输入保留运行时错误路径。

## 从没有剩余值理解never

它表示空集合：没有值能合法属于它。正常返回空值的函数并不返回这个类型，忽略返回值也不是它。抛错函数永不正常返回，控制流后续不可达；联合所有分支被排除后，剩余同样为空。用集合理解，比把它翻译成“什么都没有”更准确。

空集合和联合组合不增加可能，和某些交叉结合则可能让条件不可满足。看到属性突然是不可能类型，先检查冲突约束、过滤条件和索引关联，不要一律断言回目标。它常是模型错误的有用信号。

## 可执行的新增状态报警

```ts
type Job = { state: 'done'; result: string } | { state: 'failed'; code: string }
function impossible(value: never): never { throw new Error('未处理状态') }
function describe(job: Job): string {
  switch (job.state) {
    case 'done': return job.result
    case 'failed': return job.code
    default: return impossible(job)
  }
}
console.log(describe({ state: 'failed', code: 'TIMEOUT' }))
```

先通过，再给Job增加运行中分支，默认位置应编译失败。新增状态后每个消费点都得到提醒，避免默认返回空串掩盖遗漏。实际外部JSON仍可能未知状态，入口先验证；兜底抛错保留运行防线，不假设静态不可能就可以执行任意代码。

## 与void、undefined的对照

无值返回可正常结束，缺失值本身也是真实值，不可能类型则没有合法返回。回调要求忽略结果的兼容规则比较宽，不代表函数绝不会返回；不要拿它判断是否异步。无限循环虽然可推导不返回，却可能阻塞整个服务，类型成立不是实现合理。

## 类型运算里的空集合

条件过滤把不需要分支变成空集合，然后联合合并自然消失。分发遇到空联合又可能完全不计算分支，下一课会详解；判断一个类型是否为空需避免意外分发。测试普通联合、空集合和未知类型，不能只用一个正常文本样本。

练习为上传新增取消状态，列出展示、重试和审计三个消费者，确认遗漏都能报警。验收能解释每种来源和实际错误，而不是只背一个兜底函数。

[阶段目录](./index.md) · [TypeScript 路线](../index.md) · [官方手册](https://www.typescriptlang.org/docs/handbook/)

[上一课](../02-控制流与泛型/02-自定义类型守卫.md) · [下一课](../02-控制流与泛型/04-泛型.md)

