---
title: const 绑定与可变对象
description: 通过机制、完整代码、边界和实验学习const 绑定与可变对象。
---

# const 绑定与可变对象

<MechanismDiagram id="es6-binding-initialization" title="词法绑定：环境建立与初始化" />

**读图：** 左侧按进入作用域、建立绑定和执行初始化推进；右侧区分初始化前读取与完成后读取。箭头表示执行时刻，不能将声明前的名字当成不存在而去读外层。循环每轮绑定与对象共享又是另一层，const只约束重新赋值。

## 不变的是引用绑定

const 创建不能重新赋值的词法绑定，声明时必须初始化。它不保证被引用对象内部不变。配置对象用 const 声明后仍能改属性，数组仍能 push，Map 仍能 set。把 const 翻译为“整个值永久冻结”会让状态管理和并发推理出错。

```js
const settings = { retries: 2, tags: ['safe'] }
settings.retries = 3
settings.tags.push('local')
console.log(settings)
try {
  settings = { retries: 0 }
} catch (error) {
  console.log(error.name)
}
const frozen = Object.freeze({ nested: { count: 1 } })
frozen.nested.count = 2
console.log(frozen.nested.count)
```

先看到对象内容已改变，再看到 TypeError，最后输出二。Object.freeze 是运行时冻结当前对象的能力，但示例只有浅层冻结，nested 指向的另一个对象仍可变。const 与 freeze 处理不同问题，组合使用也不自动变成任意数据的深度不可变系统。

## 为什么工程仍然优先 const

const 表达当前作用域不会把这个名字改指向别处，缩小阅读者需要追踪的状态。函数拿到同一个服务实例、模块导出某个仓库引用时，这个约束有帮助。它不应被宣传成线程安全；共享对象、SharedArrayBuffer 或外部数据库仍有自己的并发机制。

对可变数组使用 const 并不错误，只要函数明确拥有修改权。若 API 需要返回独立快照，应构造副本，并考虑嵌套引用。浅复制平坦商品记录足够，但包含数组与 Map 时要进一步定义复制策略；不要把一种通用深拷贝技巧套到所有对象。

## 同一作用域与初始化

const 和 let 都不能在同一作用域重复声明，块内同名则属于另一个绑定。声明之前访问会落入暂时性死区。循环中每次生成绑定时也能使用 const，例如 for...of 每次得到新的 item；普通计数循环需要 index += 1，就不能把 index 声明 const。

模块实时绑定也有类似需要区分的层次。导入者不能重新给 importedName 赋值，不代表导出的对象内容不会变化。大型系统中，稳定引用配合可控方法修改状态，比任意调用者直接改属性更可维护。

## 失败案例

假设一个返回库存记录的方法直接返回内部 Map 中的对象。调用者拿到 const item 后修改 quantity，仍会改变仓库，因为二者指向同一记录。修复应在仓库边界返回快照或采用不可变数据约定，给调用者加 const 无法隔离引用。

## 冻结为何挡不住所有修改

`Object.freeze` 把当前对象的自有数据属性变为不可写、不可配置，并禁止扩展对象。它不会沿属性值递归访问其他对象，也不会把所有标准库内部状态变成只读。例如冻结一个 Map 的外壳并不禁止它的 `set`，因为条目存放在 Map 的内部槽里，并不是名为某个键的普通自有属性。为此把“已经 freeze”当成数据结构的统一只读接口会产生漏洞。

```js
const catalogue = Object.freeze(new Map([['A', 1]]))
catalogue.set('A', 2)
console.log(catalogue.get('A'), Object.isFrozen(catalogue))
```

在 `node frozen-map.mjs` 中执行会得到 `2 true`，两项结果并不矛盾。冻结检查报告对象属性层的状态，Map 方法仍能更新其条目。深冻结也需要处理循环引用、访问器、Map 和 Set 等不同语义，不能只对所有字段递归调用一次就宣布通用安全。

接口设计通常更简单：不把内部集合交给调用者，只暴露所需查询和受约束修改方法；返回的平坦记录复制成快照，嵌套值则单独约定。库存实验目前公开 `items`，因此方法层的快照只能防止无意修改返回值，无法阻止调用者直接写内部 Map。读懂这个限制，才能区分编码约定、运行时保护和真正的访问控制。

## 练习与验收

分别测试原始值重新赋值、对象属性修改、数组 push、浅冻结嵌套修改和 for...of 的 const。最后为一个函数标清“谁拥有修改权，返回值是否共享引用”。能解释绑定、对象身份、浅冻结和快照这四个层次，才不会把语法约束误当作完整数据保护。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：let与块级作用域](./02-let与块级作用域.md) · [下一课：暂时性死区](./04-暂时性死区.md)

