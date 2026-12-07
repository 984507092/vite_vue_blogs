---
title: "Proxy：拦截操作与对象不变量"
description: "实验 get/set、receiver 与不变量，区分语言 Proxy 和架构代理模式。"
track: javascript
stage: 05-高阶机制与设计
order: 54
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy
---

# Proxy：拦截操作与对象不变量

<MechanismDiagram id="javascript-proxy-reflect-receiver" title="Proxy 与 Reflect：把 receiver 传到底" />

**读图：** 左列从代理属性访问进入 get/set trap，trap 可以观察操作，却仍要遵守对象不变量。横向箭头把操作转交 Reflect，并保留 receiver；当目标或原型上命中访问器时，getter/setter 的 this 才与原来的接收者保持关联。直接写 target[key] 可能使 getter 内部读取绕过代理。右列最后说明结果仍可能是失败或异常，Reflect 并不是忽略只读规则的后门。

代理能拦get/set，是否可以随意让对象表现成任何东西？Proxy包装目标并拦截语言内部操作，但必须遵守不变量。前置是对象描述符与this；本课为响应式系统打基础，不把代理当深层自动魔法。

## 拦截的层次

get在属性读取触发，set在赋值，has、deleteProperty、ownKeys等对应不同操作。只实现get/set不会追踪删除与遍历；嵌套对象也不会自动代理，需按需包装并缓存。原对象绕过代理直接修改，代理通常无法观察。

receiver影响访问器this与继承赋值，直接target[key]与Reflect.get(target,key,receiver)不总等价。代理目标若有不可配置属性等限制，trap不能随意报告矛盾结果，否则TypeError。保持默认语义再附加行为更安全。

## 完整实验

保存proxy.mjs，运行node proxy.mjs：

```js
const target = { count: 0, get doubled() { return this.count * 2; } };
const events = [];
const proxy = new Proxy(target, {
  get(object, key, receiver) {
    events.push('get:' + String(key));
    return Reflect.get(object, key, receiver);
  },
  set(object, key, value, receiver) {
    if (key === 'count' && !Number.isInteger(value)) throw new TypeError('count必须整数');
    return Reflect.set(object, key, value, receiver);
  }
});
proxy.count = 2;
console.log(proxy.doubled, events.includes('get:count'));
try { proxy.count = 1.5; } catch (error) { console.log(error.name); }
```

预期四、true、TypeError。getter通过receiver读取count，因此代理可观察；这与直接把this固定到target不同。

## 身份与内建对象

代理不是目标本身，===不同；WeakMap可缓存原对象到代理避免重复包装。Map、Date等内部槽方法在代理上调用可能需要专门处理，不能用普通对象代理通吃。私有字段也有品牌检查，代理不自动拥有目标内部状态。

Proxy不提供撤销副作用或权限沙箱。trap可以执行任意代码，输入对象若本身代理，读取也可能不纯。公开API仍需类型与范围校验，不能因包一层proxy就相信数据。

## 实际应用

响应式依赖收集、懒加载、调试日志和受限访问可使用代理。性能成本依访问模式与引擎，先测实际热点；别给所有对象一律代理。项目实现只支持普通对象get/set，明确删除、数组长度和集合未完整覆盖。

## 不变量与内建槽

不可配置不可写属性、ownKeys等有规范不变量，trap不能谎报任意结果。Map、Date和私有字段依赖内部槽，普通代理包装后方法可能报品牌错误，需要专门适配或拒绝。

响应式只get/set会漏删除、in、遍历、数组长度和集合变化，嵌套还需缓存代理身份。原对象直接写绕过代理也不会通知，接口需一致。两trap是起点，不是完整框架。

## 性能与安全

代理读取可执行任意trap，不把不可信对象当纯数据。性能按实际访问量测，安全靠权限与schema，不因包proxy自动可信。


## 代理覆盖的操作

读取属性、判断in、遍历keys、删除和定义描述符是不同内部操作，单get/set不能观察全部。响应式数组长度、集合迭代和原型链也有专门语义，扩展每项先写测试，不为了演示一句话宣称完整实现。

代理与目标身份不同，缓存映射防重复包装；直接改目标绕过通知。内建方法和私有字段可能品牌校验失败，拒绝或专门适配比假装通用更稳。


## 代理不是安全壳

trap本身可运行任意代码，对不可信对象的读写可能触发副作用。把数据解析成有限JSON记录，再验证字段，比任意代理包装更能建立边界。访问控制若依赖proxy，也要保证没有原对象旁路。

代理对象与原对象身份不同，集合键和缓存可能因此不一致。框架常维护toRaw等内部关系，教学工具不暴露所有机制；使用一致入口并记录支持类型，避免无意双重包装。


## 代理模式与Proxy API

设计模式中的代理是通过替身控制访问，例如缓存图片加载、延迟创建昂贵资源或为仓库增加日志。它可以只是一个普通对象，保持与被代理对象相同的方法接口；语言的 Proxy 则拦截底层对象操作，二者不能画等号。

若只要包住 save 方法计时，显式包装对象通常更易理解和测试；需要观察任意属性读取等元操作时才考虑 Proxy。缓存代理要定义失效，访问代理要封闭原对象旁路，远程代理还要处理网络失败。选择模式要解释具体增加的行为，而不是仅把构造器换成 new Proxy。

## 练习与验收

增加deleteProperty日志并测试in与Object.keys触发哪些trap；比较原对象直接修改。验收理解操作覆盖范围、receiver与身份，不宣称两trap即可实现完整Vue。

核验日2026-12-04。[官方参考](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy) · [阶段](./index) · [路线](../index)。

[上一课：柯里化：参数分层与部分应用](./53-柯里化与部分应用.md) · [下一课：Reflect：显式内部操作与receiver](./55-Reflect默认语义.md)

