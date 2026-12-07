---
title: Proxy 与代理不变量
description: 学习Proxy 与代理不变量的协议、执行机制与项目边界。
---

# Proxy 与代理不变量

<MechanismDiagram id="es6-proxy-receiver-forwarding" title="Proxy转发：目标、代理与receiver" />

**读图：** 消费者从代理读取属性，get trap接到目标、键与receiver。正确转发把receiver交给Reflect.get，getter内部this于是可继续是代理，读取其他字段时再次进入trap；直接target[key]则改变这一关系。末端还要遵守目标不可配置属性等不变量，代理并非任意透明或安全沙箱。

## 代理拦截对象操作

Proxy 包装目标对象并定义 traps，能够观察 get、set、has、ownKeys 等操作。它不是自动响应式系统：依赖收集、变更通知、调度与停止订阅都需要额外代码。Vue 响应式利用代理机制，但 Proxy 自身只提供语言拦截入口。

```js
const target = { quantity: 1 }
const proxy = new Proxy(target, {
  get(object, key, receiver) {
    console.log('read', String(key))
    return Reflect.get(object, key, receiver)
  },
  set(object, key, value, receiver) {
    if (key === 'quantity' && (!Number.isSafeInteger(value) || value < 0)) {
      throw new RangeError('非法库存')
    }
    return Reflect.set(object, key, value, receiver)
  }
})
proxy.quantity = 2
console.log(proxy.quantity)
try { proxy.quantity = -1 } catch (error) { console.log(error.name) }
console.log(target.quantity)
```

set 返回 Reflect.set 的布尔结果，失败时不能随意谎报成功。规范对不可配置、不可写等目标属性设有不变量，代理不能任意伪装所有对象事实。违反不变量会抛错，因此验证代理要包含冻结属性与属性描述符场景。

## receiver 为什么重要

getter 内部使用 this 时，Reflect.get 的 receiver 影响它看到代理还是目标。直接 object[key] 可能改变 getter 中后续属性读取是否继续被拦截，从而影响依赖追踪。实现转发不是只写 return target[key] 这么简单，需要理解接收者关系。

Proxy 身份与 target 不同，Map 以其中之一作键后，用另一个查不到。某些内建对象依赖内部槽，直接代理 Map 或 Date 并按普通 this 转发可能失败。通用代理库要为这些类型设计适配，不能用一个 get trap 保证所有对象透明。

## 安全与边界

代理可用于约束受控对象操作，但不是真正安全沙箱。持有 target 的代码可以绕过 proxy，外部资源也不受对象 trap 限制。用户提交任意代码时，执行环境隔离、权限和预算仍必需，不能把 Proxy 称作任意代码安全边界。

对象序列化、枚举和库内部操作也可能触发 traps，有副作用的 get 会使调试和日志改变行为。尽量保持只读观察轻量，状态改变集中在明确路径，避免访问一次属性就发起网络请求。

## 用 getter 实验观察 receiver

当目标上的 getter 再读取其他属性时，`receiver` 决定这些读取是否继续经过代理。把目标直接当作接收者，可能让外层读取看似被记录，内部依赖却漏掉；响应式系统因此需要正确转发接收者，再在此基础上建立收集和通知机制。

```js
const reads = []
const target = {
  first: 'Ada',
  get label() { return this.first + '!' }
}
const proxy = new Proxy(target, {
  get(object, key, receiver) {
    reads.push(key)
    return Reflect.get(object, key, receiver)
  }
})
console.log(proxy.label, reads)
const fixed = Object.freeze({ value: 1 })
try { console.log(new Proxy(fixed, { get() { return 2 } }).value) }
catch (error) { console.log(error.name) }
```

执行 `node proxy-receiver.mjs` 得到 `Ada!`、读取列表 `['label','first']` 和 `TypeError`。将转发改为 `object[key]` 后，getter 的接收者变为目标，只记录 `label`。最后一段则说明：不可写、不可配置的自有数据属性不能被代理谎报成别的值，即使 trap 自己返回成功，运行时也会检查不变量。

代理的身份始终与目标不同，目标内部槽也不会自动复制到代理。需要包装内建集合时，应针对方法的接收者、返回值和迭代结果设计适配，而不是把所有函数无条件绑定就宣布完全透明。调试代理应同时准备普通属性、访问器、冻结属性以及绕过目标的用例，明确公开契约实际覆盖哪些操作。

`set` trap 返回 `false` 时，严格模式下的赋值会进一步抛出 `TypeError`，所以不能只在 trap 中记录失败却让外部继续假定赋值成功。代理也只拦截经过自己的操作：`proxy.nested.count = 1` 先读取 `nested`，后续写入作用于返回的子对象；没有递归包装时，父代理不会自动观察这个写入。需要深层追踪时还要缓存目标与代理的对应关系，保证同一对象不会被反复包装成不同身份，并设计依赖解除与循环引用处理。

## 练习与验收

实现库存校验代理，测试直接 target 修改、冻结属性和 getter 的 receiver；再用 Map 比较 target/proxy 键身份。验收说明哪些操作被拦截、哪些能绕过，以及响应式框架还需要补哪些机制。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：ESModule](./22-ESModule.md) · [下一课：Reflect](./24-Reflect.md)

