---
title: "Class：构造、super与私有字段"
description: "实验类构造、super、静态成员与私有字段，识别品牌检查和回调接收者问题。"
track: javascript
stage: 02-作用域与对象
order: 21
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes
---

# Class：构造、super与私有字段

<MechanismDiagram id="javascript-prototype-property-lookup" title="原型链：读属性与写属性分开理解" />

**读图：** 从对象读取属性时，运行时先检查自有属性，再沿原型关联查找，直到命中或到达 null；如果命中访问器，getter 的接收者仍与本次访问有关。右侧给出赋值的另一条路径：继承到可写数据属性时通常在接收者上建立自有属性，继承 setter 则可能执行函数；只读属性或不可扩展对象可能导致写入失败。原型上的同名属性不会因为实例覆盖而自动被修改。

<MechanismDiagram id="javascript-this-call-site" title="this 由调用形式决定" />

**读图：** 图中分支由调用者采用的表达式决定，不能只看函数定义处。普通方法调用把点号前的对象作为接收者；提取后独立调用会失去这层关系，严格模式下通常得到 undefined。call/apply 明确传入接收者，bind 保存普通调用的接收者；箭头函数沿外层捕获 this，无法再用这些方法改绑。new 的构造语义另行处理，构造返回对象还可替代新实例。

class让对象行为更有组织，但它不是另一套脱离原型的语言。前置是继承和this；本课独立理解构造、实例字段、静态成员与私有字段，避免把下划线命名当访问控制。

## 类的不同成员

构造器初始化实例，原型方法由实例共享，实例字段每次创建，static成员属于类本身。#字段具有语言级私有访问规则，不是普通字符串属性，Reflect.ownKeys也不会像普通键那样列出。它仍不是进程安全沙箱，公开方法可以暴露数据。

类声明有词法绑定与初始化规则，不能像普通函数声明一样在前面new。类体默认严格模式。派生构造器使用this前需调用super建立实例；不要在父构造过早调用依赖子字段的方法。

## 完整实验

保存classes.mjs，运行node classes.mjs：

```js
class Counter {
  #value = 0;
  static category = 'learning';
  constructor(start = 0) { this.#value = start; }
  next() { return ++this.#value; }
  get value() { return this.#value; }
}
class LimitedCounter extends Counter {
  constructor(start, limit) { super(start); this.limit = limit; }
  next() {
    if (this.value >= this.limit) throw new RangeError('达到上限');
    return super.next();
  }
}
const counter = new LimitedCounter(1, 2);
console.log(counter.next(), Counter.category, Object.keys(counter));
try { counter.next(); } catch (error) { console.log(error.name); }
```

预期二、learning、含limit的键数组，随后RangeError。#value不是普通键，不能用counter['#value']读取真实私有字段。

## 方法身份与this

类方法不自动绑定实例，脱离调用会丢this；实例箭头字段可捕获this，但每实例创建函数。选择时考虑生命周期与测试，而不是所有方法一律箭头。super访问父层方法也有特定语义，不等同this.__proto__随意读取。

getter可像属性访问但执行代码，避免隐藏昂贵请求或不可预测副作用。静态成员用于与类相关但不属于实例的功能，不意味着全局单例；模块缓存和测试重载仍影响实例数量。

## 克隆与序列化边界

JSON只保留可序列化数据，不保留类方法和私有状态；Object.create原型也不能凭空复制#字段内部槽。深拷贝工具应拒绝不支持的自定义实例，而不是造一个看似同类却方法报错的壳。需要序列化时定义显式toJSON/fromData契约。

类适合有状态行为，不必把每个纯函数都包装类。小工具模块与对象工厂同样可维护。接口稳定、状态所有权清楚比语法形式更重要。

## 品牌检查与代理

私有字段访问要求对象具有相应内部品牌，单纯复制原型或包Proxy不保证满足。深拷贝自定义实例可能得到方法存在却调用报错的壳，因此工具应明确拒绝或使用类提供的序列化工厂。不要把Object.create当万能实例复制。

静态私有字段与继承也有接收者细节，使用时按官方规则测试。业务数据不必全藏私有字段，公开不可变记录常更方便序列化；有状态行为和不变量才是类的主要价值。

## 测试与维护

类改字段初始化顺序可能影响父构造调用，避免在构造阶段触发可覆盖逻辑。测试正常构造、非法输入、继承覆盖和销毁，不只断言instanceof。


## 序列化明确化

类可提供toData和静态fromData，输出有限JSON字段并验证恢复。不要把JSON.parse结果强行换原型就称实例，私有槽和不变量未建立。版本变化也应迁移，不让旧数据悄悄绕过构造校验。

实例箭头与原型方法各有身份和内存取舍，少量对象先清楚，热点再量测。getter应避免隐藏昂贵网络，异步能力用明确方法和状态更可理解。


## 练习与验收

写带只读getter和静态工厂的Note类，测试非法标题、脱离方法与序列化；说明私有字段能防什么、不能防什么。验收分清原型方法、实例字段和static归属。

核验日2026-12-04。[MDN参考](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes) · [阶段](./index) · [路线](../index)。

[上一课：继承：复用、替换与组合的选择](./20-继承与组合.md) · [下一课：浅拷贝：复制容器与共享内部对象](./22-浅拷贝与共享身份.md)

