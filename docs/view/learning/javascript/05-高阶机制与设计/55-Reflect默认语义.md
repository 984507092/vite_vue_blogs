---
title: "Reflect：显式内部操作与receiver"
description: "显式转发对象操作，比较 receiver、布尔返回值与自有键覆盖。"
track: javascript
stage: 05-高阶机制与设计
order: 55
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect
---

# Reflect：显式内部操作与receiver

<MechanismDiagram id="javascript-proxy-reflect-receiver" title="Proxy 与 Reflect：把 receiver 传到底" />

**读图：** 左列从代理属性访问进入 get/set trap，trap 可以观察操作，却仍要遵守对象不变量。横向箭头把操作转交 Reflect，并保留 receiver；当目标或原型上命中访问器时，getter/setter 的 this 才与原来的接收者保持关联。直接写 target[key] 可能使 getter 内部读取绕过代理。右列最后说明结果仍可能是失败或异常，Reflect 并不是忽略只读规则的后门。

Proxy里为什么经常配Reflect，而不是直接访问target？Reflect提供一组以函数形式表达对象内部操作的API，有助保留默认行为与返回结果。前置是Proxy和描述符；本课独立讲它不是“反射所有秘密”的工具。

## 操作与结果

Reflect.get/set/has/deleteProperty/ownKeys等对应常见语言操作，某些方法返回布尔成功状态而不是像Object方法一样返回目标或抛相同错误。使用时核对具体契约，不能把所有Reflect调用当安全不会抛错。

get的receiver决定访问器this，set也涉及接收者与继承行为。Proxy trap里使用Reflect可把默认语义继续传递，附加日志或依赖收集；直接target[key]可能绕过代理或改变getter看到的对象。

## 完整实验

保存reflect.mjs，运行node reflect.mjs：

```js
const prototype = { get label() { return this.name; } };
const object = Object.create(prototype);
object.name = '目标';
console.log(Reflect.get(object, 'label', { name: '接收者' }));
Object.defineProperty(object, 'fixed', { value: 1, writable: false });
console.log(Reflect.set(object, 'fixed', 2));
console.log(Reflect.ownKeys(object));
console.log(Reflect.deleteProperty(object, 'name'));
```

预期接收者、false、自有name/fixed键、true。不可写赋值返回false，严格模式普通赋值可能抛错；区别对trap返回值很重要。

## 原型与不变量

Reflect不会绕过对象不变量，代理仍需遵守目标属性限制。ownKeys包含Symbol和不可枚举自有键，Object.keys只是一部分；深拷贝若需描述符，应配合getOwnPropertyDescriptor，而不是只遍历entries。

构造与函数调用也有Reflect.apply/construct，参数与newTarget影响行为。初学者不必为所有普通调用换Reflect，它在通用工具与元编程边界更有用，业务代码优先直接清楚表达。

## 安全与可维护性

动态key仍需校验，Reflect.set不自动防原型污染，也不赋予访问授权。把用户给的路径传入通用反射工具，可能扩大执行面；受限schema与白名单优先。反射API使操作显式，不使输入可信。

## receiver的关键作用

继承getter读取this时，Reflect.get的receiver让访问保持当前代理语义；直接target[key]可能绕过依赖收集。set也影响写入位置，返回布尔状态应原样合理传递，不用true掩盖失败。

Reflect不是不抛错保证，非法参数与代理不变量仍可能失败。动态key也不自动防污染，外部字段仍白名单。元编程工具使默认操作显式，业务代码不必全部改Reflect。

## 完整键空间

Reflect.ownKeys含Symbol和不可枚举，自有描述符决定复制行为；Object.keys只覆盖一部分。深拷贝和序列化目标不同，先定义保留哪些属性再选API。


## 描述符实验

创建不可配置属性后测试delete、set和ownKeys，理解返回false与抛错区别。Proxy trap报告结果必须符合目标不变量，Reflect帮助转发默认行为但不豁免规则。

动态反射不能代替授权，外部字符串决定属性路径时仍白名单。读getter可能执行代码，复制或日志工具应明确输入类型，不把所有object当纯JSON。


## 元编程的适用范围

日常业务直接obj.name更清楚，Reflect适合代理转发、通用属性工具与动态构造。不要为显得高级把所有访问改反射，反而隐藏静态关系。使用动态key时白名单、类型与权限仍必要，API只表达操作。

测试getter的this、继承setter、不可写与Symbol键，能发现直接target访问的语义差异。每个Reflect方法返回值不同，查当前参考而非一概当布尔；错误传播也按契约保留。


## 操作返回值帮助组合

Reflect.set 返回是否成功的布尔值，Object.defineProperty 常用异常报告失败，Reflect.defineProperty 则返回布尔结果。这种统一操作形式适合 trap 转发，但 false 不是可以随便忽略的成功；严格赋值上下文仍可能因此抛错。

Reflect.ownKeys 包含字符串与 Symbol 自有键，也包含不可枚举属性；Object.keys 只列可枚举字符串键。深拷贝或工具审查选择哪种遍历，会决定哪些信息被保留。测试用 Symbol 和不可枚举字段输入，避免只拿普通字面量证明“全部属性”已覆盖。

## 练习与验收

比较Object.keys和Reflect.ownKeys，写含getter的Proxy证明receiver作用；测试不可写与不可配置属性。验收能解释返回状态和不变量，知道Reflect不是万能异常屏障。

核验日2026-12-04。[官方参考](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect) · [阶段](./index) · [路线](../index)。

[上一课：Proxy：拦截操作与对象不变量](./54-Proxy拦截.md) · [下一课：设计模式：单例与工厂的生命周期](./56-单例与工厂.md)

