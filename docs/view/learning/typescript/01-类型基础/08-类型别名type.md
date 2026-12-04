---
title: 类型别名 type
description: 独立理解类型别名 type的类型关系、运行边界与完整实验。
---

# 类型别名 type

type 为任意类型表达式取名，可以表达对象、联合、元组、函数和类型运算。它不是复制一份独立运行对象，也不自动建立名义身份。两个字段结构相同的别名通常仍可互相兼容。

```ts
type ArticleId = string
type Status = 'draft' | 'published'
type Article = { id: ArticleId; status: Status }
type Listener<Value> = (value: Value) => void
const log: Listener<Article> = article => console.log(article.id)
log({ id: '1', status: 'draft' })
```

## 别名与接口选择

interface 适合需要声明合并和对象扩展的公共契约，type 适合联合与运算。两者很多场景都能使用，团队保持一致比争论唯一正确形式更重要。但别名不能像接口那样通过同名声明合并，复杂交叉的冲突表现也不同。

type ArticleId = string 只是可读名称，不防止把 UserId 字符串传进来。若领域确实需要防误用，可以设计品牌或包装对象，并只通过已验证构造函数创建；不应到处 as ArticleId，这会抹掉约束的价值。

## 可读性与错误信息

层层嵌套的泛型与条件类型可能让诊断难读。可以给中间语义取名，如 LoadResult、ValidatedInput，让错误接近业务而不是一长串运算。抽象不是越通用越好，先找重复的稳定关系再提取。

练习：分别给状态、回调、分页与结果联合定义别名，并比较接口可以替代哪些。验收说明别名不会增加运行时验证，字符串别名为何不能区分业务 ID，以及什么需求值得更强的领域类型。

## 别名是表达式的名字

给字符串取业务名字能改善阅读，却不产生新的运行身份，也不必然阻止不同业务标识互传。结构系统比较底层关系，两个相同对象别名通常兼容；需要强区分时用包装或品牌，再由验证构造入口产生。到处强制断言会把这层约束变回装饰。

别名适合表达联合、函数、元组和条件运算，不只能描述对象。一个结果容器把成功值和失败原因绑定，让调用方按判别分支使用；一个函数别名可以明确取消参数与异步返回，减少公共接口重复。名称应表达语义，而不是把每个中间表达式都起一个抽象代号。

## 可复制的结果别名

```ts
type Lookup<Value> =
  | { found: true; value: Value }
  | { found: false; reason: 'missing' }
function lookup<Value>(values: ReadonlyMap<string, Value>, key: string): Lookup<Value> {
  const value = values.get(key)
  return value === undefined ? { found: false, reason: 'missing' } : { found: true, value }
}
const result = lookup(new Map([['one', 1]]), 'one')
console.log(result.found ? result.value.toFixed() : result.reason)
```

预期输出一。这里约定容器不把缺失值作为合法存储值，否则需要用存在性单独判断。类型表达和运行契约要一起说明，不能一个泛型名字覆盖所有可能数据语义。

## 冲突、递归与可读性

别名不能同名追加合并，交叉对象的同字段冲突也不是后者覆盖。复杂表达式先拆有业务含义的中间类型，逐步检查输入与输出，比一次写长链再强制断言容易维护。递归与映射后续独立学习，当前先确认别名没有生成对象。

练习把状态、分页、回调和结果分别命名，说明每个名字减少哪种重复；再比较接口何时更适合扩展。验收能解释可读名称与名义身份区别，不把给标识起别名当运行验证或权限保护。

[阶段目录](./index.md) · [TypeScript 路线](../index.md) · [官方手册](https://www.typescriptlang.org/docs/handbook/)

[上一课](../01-类型基础/07-接口interface.md) · [下一课](../01-类型基础/09-函数类型.md)

