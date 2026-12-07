---
title: "call、apply与bind：显式接收者和部分应用"
description: "显式指定接收者和参数，说明 bind 的函数身份与手写简版的构造限制。"
track: javascript
stage: 02-作用域与对象
order: 18
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind
---

# call、apply与bind：显式接收者和部分应用

<MechanismDiagram id="javascript-this-call-site" title="this 由调用形式决定" />

**读图：** 图中分支由调用者采用的表达式决定，不能只看函数定义处。普通方法调用把点号前的对象作为接收者；提取后独立调用会失去这层关系，严格模式下通常得到 undefined。call/apply 明确传入接收者，bind 保存普通调用的接收者；箭头函数沿外层捕获 this，无法再用这些方法改绑。new 的构造语义另行处理，构造返回对象还可替代新实例。

this课解释调用规则，本课学习显式调用与创建绑定函数。call立即执行并逐个传参，apply立即执行并接收类数组参数列表，bind返回新函数等待调用。前置是this和函数值，不把三者都叫“改变this”而忽略执行时机。

## 参数与函数身份

bind可以预先固定部分参数，后续实参接在后面；返回函数有新身份，移除事件监听必须保存它。重复调用bind生成不同函数，即使原函数和接收者相同，也不能互相解绑。箭头函数this不可重新绑定，bind仍可能预置参数。

绑定函数与构造调用有专门规则，new时this处理不同，不能用一个简单闭包模拟所有原生语义。教学手写bind若没有处理构造、原型和元数据，就应明确仅支持普通调用，不宣称完整实现。

## 完整实验

保存binding.mjs，运行node binding.mjs：

```js
function describe(prefix, suffix) { return prefix + this.title + suffix; }
const note = { title: 'JavaScript' };
console.log(describe.call(note, '[', ']'));
console.log(describe.apply(note, ['<', '>']));
const reader = describe.bind(note, '主题:');
console.log(reader('!'));
console.log(reader === describe.bind(note, '主题:'));
const values = { 0: 'a', 1: 'b', length: 2 };
console.log(Array.prototype.join.call(values, '-'));
```

预期方括号、尖括号与主题字符串，身份比较false，最后a-b。借用数组方法要求目标满足相应访问语义，不是把对象真正变成数组。

## 部分应用与柯里化区别

bind预置参数属于部分应用；柯里化把多参数函数转换成逐层接收参数的形式，后面独立讲。它们都能复用函数，但目的与调用结构不同。不要为了函数式风格把简单调用绕多层，命名清楚更重要。

现代展开可替代很多apply参数场景，例如fn(...args)，但接收者仍需处理。Math.max(...largeArray)可能受实参数量限制，大数据用循环或reduce；语法简洁不代表没有资源边界。

## 实际回调管理

在构造时保存this.handle = this.handle.bind(this)，注册与移除用同一身份；或使用明确箭头实例字段并清理。框架生命周期中重复绑定会积累监听。闭包和bind都能保留对象引用，解绑后也要丢弃无用引用，避免长期持有。

显式接收者不等于权限。外部对象可能有getter、代理和恶意方法，借用操作可能执行其行为；对不可信数据先规范化。不要用call动态调用任意外部名称对应的方法，白名单仍必要。

## 可维护的回调身份

在初始化阶段保存绑定函数，注册和移除复用；每次调用bind都会新建身份，Set也按身份去重。若多个事件共享同一方法，可分别保存取消函数，销毁统一处理，避免组件反复挂载后一次点击执行多遍。

绑定持有接收对象，长期缓存绑定函数会延长其生命周期。取消监听后若全局数组仍保存函数，数据仍可达；内存问题要看完整引用图，不把bind当泄漏本身。

## 通用工具边界

apply接受类数组参数列表，展开依赖可迭代协议，二者并非所有对象都等价。超大参数列表可能超限，批量数值用循环更稳。选择语法时同时考虑接收者、协议和规模。


## 部分应用的数据所有权

预置对象参数后对象仍可变，绑定函数不自动深复制。配置应不变时规范化或冻结适当层；共享状态则明确更新入口。长寿命绑定函数持有参数和接收者，缓存需要释放策略。

手写bind普通版可用闭包加apply，但构造、name、length和原型等语义都不完整。课程实验声明范围，生产优先原生，不用能运行一次就称规范实现。


## 练习与验收

实现一个仅普通函数调用的partial工具，说明它不处理this；再用bind保存监听身份并测试取消。验收区分立即执行、返回函数和预置参数，知道手写简版与原生bind边界。

核验日2026-12-04。[MDN参考](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind) · [阶段](./index) · [路线](../index)。

[上一课：this：调用方式决定接收者](./17-this调用规则.md) · [下一课：原型链：属性查找与共享行为](./19-原型链.md)

