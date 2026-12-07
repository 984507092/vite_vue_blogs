---
title: Reflect 与对象操作转发
description: 学习Reflect 与对象操作转发的协议、执行机制与项目边界。
---

# Reflect 与对象操作转发

<MechanismDiagram id="es6-call-receiver-and-lexical-this" title="函数调用：动态接收者与词法this" />

**读图：** 左列是普通方法由调用方式取得接收者，再由Reflect.apply显式转发；右列是箭头在定义时取得外层this，call与bind不能改写该来源。两列是对照，不是箭头从普通方法自动转换而来。rest收集参数只处理实参列表，不自动保留this和返回契约。

## 以函数形式表达内部操作

Reflect 提供 get、set、has、ownKeys、defineProperty、apply、construct 等方法，使对象操作可以显式传参和返回结果。它不是装饰器元数据库 reflect-metadata，两者名称相似但层次不同。Nest 的元数据功能不能仅凭 Reflect 对象存在就工作。

```js
const object = { value: 1 }
console.log(Reflect.set(object, 'value', 2), Reflect.get(object, 'value'))
console.log(Reflect.defineProperty(object, 'fixed', { value: 3, writable: false, configurable: false }))
console.log(Reflect.set(object, 'fixed', 4))
console.log(Reflect.ownKeys(object))
function add(value) { return this.base + value }
console.log(Reflect.apply(add, { base: 10 }, [2]))
```

对不可写 fixed 设置返回 false，而不是假装已更新。Object.defineProperty 失败与 Reflect.defineProperty 的错误表现有差别，选方法时应决定如何处理返回值；非法参数等仍可能抛错，不能把所有 Reflect 方法理解为永不异常。

## 代理中的默认行为

traps 中使用 Reflect 对应操作，可以保留接收者与属性语义。但如果对代理本身递归 Reflect.get，可能再次触发同一 trap，造成递归；通常转发目标并传正确 receiver。理解目标、代理和接收者的三个参数，比套用模板更重要。

Reflect.ownKeys 包含自有字符串和 Symbol 键，也包含不可枚举字段。Object.keys 只返回自有可枚举字符串键。做序列化或公开 DTO 时，不要因为 ownKeys 看得全就全部复制，可能把内部标识与秘密带出去。

## 调用与构造

Reflect.apply 显式给出函数、this 和实参数组，适合包装器保持调用关系；箭头的词法 this 不会因此改变。Reflect.construct 控制构造行为和 newTarget，属于高级元编程，不需要在普通业务中到处使用。能用普通 new 表达清楚时，保持直接。

反射能力也不等于权限。能够检查属性描述符不意味着有权修改用户资源；语言对象层约束与 HTTP 身份授权是不同层。教程把这些名称并排区分，避免把 Nest 的装饰器、JS Reflect 和安全检查混成一个概念。

## 成功标记和异常是两条失败路径

Reflect 把许多语言操作写成函数，但没有把所有失败统一变成 `false`。在合法对象上定义不被允许的属性通常返回布尔失败；目标类型错误、getter 自己抛错或代理违反不变量仍会抛异常。因此包装器既要检查布尔结果，又不能不加区分地吞掉异常，否则调用者无法知道是规则拒绝还是程序故障。

```js
const target = Object.preventExtensions({})
console.log(Reflect.defineProperty(target, 'extra', { value: 1 }))
try { Object.defineProperty(target, 'extra', { value: 1 }) }
catch (error) { console.log(error.name) }
try { Reflect.get(null, 'value') }
catch (error) { console.log(error.name) }
const receiver = { value: 9 }
console.log(Reflect.get({ get result() { return this.value } }, 'result', receiver))
```

运行 `node reflect-failure.mjs` 依次输出 `false`、两个 `TypeError` 和九。第三个参数只指定访问器读取中的接收者，不会把 `receiver` 合并进目标或改变原型；数据属性直接返回自身保存的值时，也不会凭空改读另一个对象的同名字段。

Reflect 不是构造器，不能用 `new Reflect()` 创建实例，它是一组标准操作入口。`reflect-metadata` 库增加的元数据方法属于另一套 API，ES2015 的 `Reflect` 没有 `getMetadata`。在 Nest 中发现该方法不存在，应检查相关库是否加载和编译元数据配置，而不是误判当前引擎完全不支持 Reflect。先确定操作所属层次，错误才会落到正确的依赖上。

`Reflect.has` 类似 `in`，会沿原型链查找；`Reflect.ownKeys` 只列当前对象的自有键。这两个接口因而不能互相代替。例如继承来的 `toString` 可能通过存在性检查，却并不是用户提交的自有字段。解析外部记录时，先确定是否接受继承属性，再使用自有描述符或可靠的自有属性检查。反射看得更细，不代表结果天然适合直接对外公开，仍要遵循字段允许列表。

## 练习与验收

对可写、只读、访问器与 Symbol 属性分别比较 get/set/defineProperty/ownKeys。再写保持 this 与返回值的函数包装器，测试箭头与普通函数差异。验收能说明每个方法的成功结果、失败返回与异常边界，并区分 Reflect 和 reflect-metadata。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：Proxy](./23-Proxy.md) · [下一课：Unicode与字符串](../05-内建能力/25-Unicode与字符串.md)

