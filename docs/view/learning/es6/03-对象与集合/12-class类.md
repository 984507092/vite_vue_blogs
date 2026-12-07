---
title: class 类与实例方法
description: 从对象模型、可运行例子和工程边界理解class 类与实例方法。
---

# class 类与实例方法

<MechanismDiagram id="es6-class-definition-instance" title="Class：定义、构造和派生字段" />

**读图：** 左列先定义类并处理静态成员，再由构造调用建立实例；派生路径进入父构造后，子类字段尚未全部准备，所以父构造调用覆盖方法可能过早读取。右列表示实例字段完成后进入派生构造后续代码，私有品牌和真实构造语义不能靠修改原型补齐。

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

## 类方法的可枚举性为什么影响组合

类原型方法通常不可枚举，`Object.assign({}, Counter.prototype)`并不会像复制普通可枚举字面量方法一样带走它们。这是许多旧Mixin例子迁移失败的原因；需要复制行为时先定义描述符、冲突和super规则，不能把类实例当扁平记录。继承保留一条原型关系，Trait或Mixin则是应用模式，分别见[Mixin类工厂](../11-规格提案与编程实践/92-Mixin类工厂.md)与[Trait冲突](../11-规格提案与编程实践/93-Trait冲突与描述符.md)。

现代类还需将不同年份分清：[私有字段与品牌](../09-对象函数与类进阶/68-私有字段与品牌检查.md)和[字段静态初始化](../09-对象函数与类进阶/69-类字段与静态初始化.md)属于ES2022；[new.target与内建继承](../09-对象函数与类进阶/70-new-target与内建继承.md)连接构造调用与派生结果。原始ES2015类语法并不自动提供这些全部能力，旧转译器的赋值式字段与原生定义式字段也可能不同。

比较实例字段、原型方法和静态方法的位置，测试提取方法导致的 this 问题，再用 bind 修复。尝试非法构造输入，确认错误发生在对象进入业务之前。验收说明 class 解决代码组织和原型表达，不提供自动校验、依赖注入、线程安全或持久化。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：增强对象字面量](../02-表达式与函数/11-增强对象字面量.md) · [下一课：extends与super](./13-extends与super.md)

