---
title: any 与 unknown
description: 学习any 与 unknown的静态规则、真实运行边界和可重复实验。
---

# any 与 unknown

<MechanismDiagram id="typescript-control-flow-narrowing" title="类型收窄：沿可达分支保存事实" />

**读图：** 左列是运行时代码做出的检查，右列是检查器据此缩小当前位置可能的值集合。分支返回后，不可达的成员会被排除；判别字段能保留载荷与状态之间的关联。用户写的类型谓词可能被检查器信任，因此谓词实现错误会制造虚假的证据。可变对象在回调或异步间隙可能改变，收窄不是给外部系统加锁；需要稳定事实时显式保存经过验证的值。

any 会绕过很多静态检查，并可能传播到后续表达式；unknown 表示尚未知道类型，使用前必须检查。接收 JSON、插件返回和异常时优先用 unknown，再通过解析变成业务类型。两者都不改变运行时值，区别在于检查器允许你做什么。

```ts
function titleOf(input: unknown): string {
  if (typeof input !== 'object' || input === null || !('title' in input)) {
    throw new TypeError('缺少标题')
  }
  if (typeof input.title !== 'string') throw new TypeError('标题必须是字符串')
  return input.title.trim()
}
console.log(titleOf({ title: ' TypeScript ' }))
```

## 不安全如何扩散

JSON.parse 的标准声明返回 any，直接把结果传给函数会使错误隐藏。先赋给 unknown，强制经过边界解析，再返回只包含允许字段的新对象。直接 as Article 看起来简洁，却没有发生验证。泛型参数也不能替未知 JSON 自动证明结构。

使用 any 连接旧库时，应限制在很小适配层，给出注释与真实运行测试，避免公共 API 返回 any。unknown 则适合保留不确定性，迫使调用者承担检查，但不能把所有函数都写成 unknown 后在内部随意断言，丢掉本来可以表达的类型关系。

## 与联合相处

unknown 与很多类型做联合会使整体仍未知，因为允许集合已经包含所有值；any 的特殊兼容行为更容易掩盖约束。不要依靠复杂类型运算“洗干净” any，最有效办法是让不可信入口使用解析器，正常领域代码保持具体类型。

练习：给不可信接口返回补解析器，测试 null、数组、数字和字段错误。验收证明错误在入口被拒绝，而不是直到页面调用 trim 才崩溃；解释为什么 any 能通过检查也可能失败。

## 两种不确定性为何待遇不同

任意类型会关闭许多检查，成员访问、调用与赋值继续传播，错误可能到很远才在运行发生。未知类型保留“不知道”的事实，不能直接使用，必须建立证据。它更适合作为外部入口，不代表整个业务层都应该充满未知；解析成功后应返回准确类型，消费者正常推导。

任意类型在联合和条件运算中有特殊行为，不能用一个复杂工具类型把它洗成可信。真正的修复是收紧入口或声明，限制不安全适配层。旧库声明不全可局部处理，但公共函数继续返回任意类型会让全项目失去保护。

## 对照实验

```ts
function parseTitle(input: unknown): string {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('需要对象')
  if (!('title' in input) || typeof input.title !== 'string') throw new Error('需要标题')
  return input.title.trim()
}
for (const text of ['{"title":" hi "}', '{"title":3}', 'null']) {
  const parsed: unknown = JSON.parse(text)
  try { console.log(parseTitle(parsed)) }
  catch (error) { console.log(error instanceof Error ? error.message : '未知异常') }
}
```

预期合法标题、类型错误、对象错误。将解析结果先接为未知，让编译器强迫你经过检查；直接从标准JSON接口拿到任意类型再传业务，类型看似通过却没有任何证据。

## 异常值与字典

捕获值也可能不是标准错误实例，先判断再读消息。字典的未知值适合逐键验证，但对象判定还要排除空值与数组，属性存在也不保证内容类型。数字额外检查有限与范围，字符串额外检查长度，结构与业务分别完成。

练习在旧库适配处只允许一处任意类型，并用真实输入测试输出；其他模块保持具体契约。验收找到不安全值最初进入位置并在那里修复，而不是每层再断言一次。未知是等待证明的边界，任意是主动放弃部分检查，两者不是同义词。

[阶段目录](./index.md) · [TypeScript 路线](../index.md) · [官方手册](https://www.typescriptlang.org/docs/handbook/)

[上一课](../01-类型基础/12-字面量类型.md) · [下一课](../01-类型基础/14-null与undefined.md)

