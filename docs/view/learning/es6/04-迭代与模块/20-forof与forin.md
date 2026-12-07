---
title: for...of 与 for...in
description: 学习for...of 与 for...in的协议、执行机制与项目边界。
---

# for...of 与 for...in

<MechanismDiagram id="es6-pattern-iterator-close" title="数组解构：推进、跳项与关闭" />

**读图：** 从可迭代入口取得游标，每个位置推进一次；跳项只是不建立绑定，并不跳过next工作。满足有限模式后，按协议请求提前关闭，来源finally因此可能执行。rest则继续收集到结束，所以无限来源不能直接用它全量物化。

## 一个遍历值，一个枚举属性

for...of 消费迭代协议中的值，适合数组、字符串、Map、Set 与生成器；for...in 枚举可枚举字符串属性，包含适用范围内继承属性。两者任务不同，不能因为都写 for 就互相替换。数组索引是属性名，for...in 得到的通常是字符串。

```js
const values = ['a', 'b']
values.extra = 'metadata'
for (const value of values) console.log('value', value)
for (const key in values) console.log('key', key)
const parent = { inherited: 1 }
const child = Object.create(parent)
child.own = 2
for (const key in child) console.log(key, child[key])
```

for...of 输出 a、b，不读取 extra；for...in 可以看到索引与 extra，子对象还能枚举继承字段。若只处理自有属性，需要用 Object.prototype.hasOwnProperty.call 等检查，不能信任对象自己可能被覆盖的 hasOwnProperty 方法。

## Map 解构与数组条目

Map 的默认迭代值是 [key,value] 条目，因此常写 for (const [key,value] of map)。数组默认迭代元素，需要索引时使用 entries。每轮 const 创建当前绑定，不允许循环体内给名字重新赋值，但元素对象仍可变。

遍历时修改集合会影响结果，规则取决于数据结构。删除尚未访问元素、添加新元素或改变数组长度都可能改变后续观察，不能把循环当作静态快照。需要稳定处理一批数据时先创建受控快照，并说明内存成本与嵌套引用。

## 提前停止

for...of 可以 break、continue、return，forEach 回调中的 return 只返回当前回调，不会结束外层函数。若回调是 async，forEach 也不等待所有 Promise。异步需要串行循环或有界并发，而不是把 for...of 和 forEach 当成纯样式偏好。

普通对象没有默认 iterable，要遍历字段可用 Object.keys 配合循环；Object.entries 属于后续标准。给对象随意加迭代器也可能改变展开等消费方式，应该把这种协议当公开 API 设计。

## 稀疏数组会暴露循环选择的含义

数组迭代器按照索引位置读取值，因此空槽会表现为 `undefined`；`for...in` 则只枚举存在且可枚举的字符串属性，不会为不存在的索引创建结果。按位置处理表格时应关心前者，检查对象实际有哪些字段时应关心后者。这个区别也说明不能用其中一个结果长度反推另一个语义。

```js
const sparse = new Array(3)
sparse[1] = 'middle'
const positions = []
const properties = []
for (const value of sparse) positions.push(value)
for (const key in sparse) properties.push([key, typeof key])
console.log(positions)
console.log(properties)
```

运行 `node loop-kinds.mjs`，第一行含三个位置，前后为 `undefined`，第二行只有 `['1','string']`。如果数据处理要保留缺失格的位置，按属性枚举会改变位置关系。反过来，若遍历一个稀疏且长度极大的数组，`for...of` 仍会逐个读取索引，长度预算就十分重要。

ES2015 对 `for...in` 的枚举顺序没有后来标准那么完整的规定，本课不应把当前引擎观察到的所有顺序当作原始版本承诺。需要业务排序就显式取自有键并排序，需要列表顺序就使用数组或有约定的迭代器。处理外部字典还要过滤继承属性，避免把原型上的辅助字段误当用户数据，循环语法本身不会替你建立字段白名单。

属性可枚举性与属性可访问性也不同。`for...in` 不列出 Symbol 和不可枚举属性，不能以枚举结果作为“对象只有这些字段”的证明；`for...of` 则甚至可能由自定义迭代器产出根本不在对象属性表中的值。做协议校验应依据明确字段及描述符规则，做数据计算依据迭代器契约，做用户授权依据业务身份。三者都可能接收一个对象，但不能把一次循环当成所有检查的替代品。

## 练习与验收

在数组添加额外属性、给对象加原型属性，预测两种循环；再比较 forEach 的 return 与 for...of 的 break。验收区分属性枚举、迭代值、顺序、快照与异步等待，能为真实需求选择正确循环而不只追求新语法。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：迭代器协议](./19-迭代器协议.md) · [下一课：Generator生成器](./21-Generator生成器.md)

