---
title: class 类与实例方法
description: 从对象模型、可运行例子和工程边界理解class 类与实例方法。
---

# class 类与实例方法

## 类建立构造与原型关系

class 提供组织构造器、实例方法和静态方法的语法，它仍运行在 JavaScript 对象与原型体系之上。实例字段通常在 constructor 中初始化，方法位于原型；static 方法属于类构造器本身。类不是 TypeScript 接口，也不会自动为外部数据做校验。

```js
class Counter {
  constructor(initial = 0) {
    if (!Number.isSafeInteger(initial)) throw new TypeError('非法初值')
    this.value = initial
  }
  increment() { this.value += 1; return this.value }
  static fromText(text) { return new Counter(Number(text)) }
}
const first = new Counter(1)
const second = new Counter(2)
console.log(first.increment(), second.value)
console.log(first.increment === second.increment)
console.log(Counter.fromText('3').value)
```

输出二、二、true 和三。两个实例有不同 value，却共享原型上的 increment 函数。类方法不是每实例复制的所有代码，也不是自动绑定；const fn = first.increment 后直接 fn()，严格模式下 this 不再是 first，通常失败。

## 语义与版本

类体中的代码处于严格模式，类构造器要用 new 调用。类声明的初始化也有死区，不能像某些函数声明那样任意提前调用。私有字段 #value、公共类字段以及标准装饰器来自后续语法，不应在 ES2015 入门时不加说明地混入。

ES2015 没有内建私有实例字段，可以使用闭包或 WeakMap 实现一些封装，但需要理解内存与身份。给属性加下划线只是一种约定，调用者仍然能访问。封装的目的，是让状态变化经过校验，而不是让变量名字看起来隐藏。

## 面向服务的使用

Nest 的 Service 常用 class 声明，但 DI、生命周期与装饰器元数据来自框架。JavaScript class 本身不会注册服务或决定单例。new Service() 与让框架容器创建实例是不同路径，后者还涉及依赖解析和测试替换，不能在语言课中混称。

库存项目的 Inventory 使用构造器验证初始数据，再通过 adjust 控制增减。通过查询方法拿到的记录是快照，修改快照不会写回内部实体。不过当前 `items` 仍是公开 Map，调用者可以绕过方法直接修改；因此这里只建立方法使用约定，并未实现不可绕过的状态隔离，项目仍是单进程内存模型。

## 用属性检查确认方法放在哪里

类声明同时建立构造器对象和实例原型对象。实例通常没有自己的方法属性，读取方法时沿原型链找到同一个函数；静态方法则在构造器上，实例沿自己的原型链不会找到它。类语法里的原型方法不可枚举，因此枚举实例字段和复制实例都不会自动带上这些方法。

```js
class Stock {
  constructor(quantity) { this.quantity = quantity }
  read() { return this.quantity }
  static empty() { return new Stock(0) }
}
const stock = Stock.empty()
console.log(Object.keys(stock))
console.log(Object.getPrototypeOf(stock) === Stock.prototype)
console.log(stock.hasOwnProperty('read'), typeof stock.empty)
console.log(Object.getOwnPropertyDescriptor(Stock.prototype, 'read').enumerable)
```

执行 `node class-shape.mjs` 得到 `['quantity']`、`true`、`false undefined` 和 `false`。这组结果能解释为什么将实例交给 JSON 或 `Object.assign` 后，只留下数据，却没有行为。恢复时应先校验输入，再经构造器建立实例；修改普通对象的原型也不能保证构造器里的校验和内部初始化真的执行过。

构造校验还不等于所有状态迁移都合法。前面 Counter 的 `fromText` 只演示静态工厂位置，`Number('')` 会得到零，递增也可能越过安全整数；生产接口应定义文本格式并校验更新后的值。按“原始输入、内部状态、每次转移、对外快照”分别检查，才能避免给类加了构造器就误以为领域约束已经闭合。

## 练习与验收

比较实例字段、原型方法和静态方法的位置，测试提取方法导致的 this 问题，再用 bind 修复。尝试非法构造输入，确认错误发生在对象进入业务之前。验收说明 class 解决代码组织和原型表达，不提供自动校验、依赖注入、线程安全或持久化。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：增强对象字面量](../02-表达式与函数/11-增强对象字面量.md) · [下一课：extends与super](./13-extends与super.md)

