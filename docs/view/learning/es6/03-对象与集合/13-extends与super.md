---
title: extends 继承与 super
description: 从对象模型、可运行例子和工程边界理解extends 继承与 super。
---

# extends 继承与 super

## 继承需要保持父类契约

extends 建立子类与父类的原型关系，super 调用父构造器或父方法。派生类构造器在使用 this 前必须完成 super，因为父构造负责建立实例基础。继承不是把父类代码复制一遍，原型查找和方法覆盖仍参与执行。

```js
class Product {
  constructor(title) { this.title = title }
  label() { return this.title }
}
class Book extends Product {
  constructor(title, pages) {
    super(title)
    if (!Number.isSafeInteger(pages) || pages < 1) throw new RangeError('非法页数')
    this.pages = pages
  }
  label() { return super.label() + ' / ' + this.pages }
}
const book = new Book('ES6', 100)
console.log(book.label(), book instanceof Book, book instanceof Product)
```

输出带页数标签以及两个 true。子类覆盖 label 时可以调用父实现，this 仍是当前实例。super 不是一个可以随意保存和传递的普通对象变量，它有与方法定义位置相关的语义，不应该为了动态技巧不断修改原型链。

## 组合经常比继承更直接

日志、缓存和权限未必是服务的子类型。用 extends 把它们叠成多层基类，会让构造和状态关系难追踪；把依赖作为参数传入通常更清楚。Nest DI 的 Provider 关系也不是必须通过继承实现，接口契约、组合和注入可以独立成立。

如果子类改变父类接受的参数或返回承诺，调用者可能在以父类使用时失败。例如父类允许所有商品，子类却在普通查询时要求某个专有字段，继承语法合法也不等于替换契约合理。语言机制和设计原则需同时检查。

## 内建类型与序列化

扩展 Array 等内建类型涉及物种构造与返回类型，初学者不必为一个列表工具建立子类。普通数组配合纯函数通常更容易验证。JSON 序列化只保存数据，不保留 Book 原型，恢复后要重新验证并构造，不能仅靠 instanceof 判断原始 JSON 合法。

跨执行环境也可能影响 instanceof，例如不同 iframe 各有自己的构造器。判断外部数据用结构与协议更可靠，instanceof 适合受控运行对象身份，不是全网络类型系统。

## 继承实际上建立两条查找链

`Book.prototype` 的原型是 `Product.prototype`，这条链让实例找到父类实例方法；`Book` 构造器对象的原型则是 `Product`，这条链让子类找到父类静态方法。它们是两条关系，不能用“子类复制了父类所有属性”解释。实例自己的字段仍由构造时实际执行的代码创建。

```js
class Entity {
  constructor(id) { this.id = id }
  describe() { return 'id=' + this.id }
  static kind() { return 'entity' }
}
class Note extends Entity {
  describe() { return super.describe() + ':note' }
}
const note = new Note('N1')
console.log(Object.getPrototypeOf(Note) === Entity)
console.log(Object.getPrototypeOf(Note.prototype) === Entity.prototype)
console.log(Note.kind(), note.describe())
```

运行 `node inheritance.mjs` 输出两个 `true` 和 `entity id=N1:note`。省略派生构造器时，默认构造行为将参数交给父类。`super.describe()` 决定从哪里寻找方法，但调用时的接收者仍是 `note`，所以父方法读取子实例上的 `id`，不会创建一个隐藏的父实例。

应特别避免父构造器调用可被覆盖的方法：动态查找可能进入子类实现，此时子类自己的字段尚未初始化。结果可能是读取 `undefined` 或提前产生副作用。初始化尽量只设置本层明确拥有的状态，完整构建后再显式执行业务动作。这个顺序问题与语法是否允许覆盖无关，也是深层继承比组合更难调试的实际原因。

## 练习与验收

给子类添加失败输入，确认父初始化和校验顺序；比较方法覆盖与组合包装两种实现。再 JSON 往返一次，观察实例方法是否存在。验收解释 super 的时机、原型关系、替换契约和序列化损失，不把继承等同于复用全部业务逻辑的默认方案。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：class类](./12-class类.md) · [下一课：Symbol](./14-Symbol.md)

