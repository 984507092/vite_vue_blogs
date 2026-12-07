---
title: "thenable：不同异步实现如何互操作"
description: "从自定义then对象理解结构协议、接收者和有副作用的属性读取。"
track: promise
stage: 02-采用与调度
order: 11
date: 2026-12-04
sources:
  - https://promisesaplus.com/
---

# thenable：不同异步实现如何互操作

<MechanismDiagram id="promise-first-notification-lock" title="首次通知锁与最终结算是两层状态" />

**读图：** 左列是某次 thenable 调用自己的 called 保护，首次成功或失败通知先占用决定权，后续通知与调用后抛错不再改写这次决定。右列说明成功通知的值还会递归采用：如果它是 pending Promise，外层仍 pending，但已经不能被同一次调用随后发出的 reject 抢走。外部构造器 resolve/reject 的首次决定锁与每层 thenable 的 called 也应分开管理，不能只用最终 state===pending 作为全部保护条件。

<MechanismDiagram id="promise-resolution-read-once" title="A+解析：身份、类型与一次性读取then" />

**读图：** 图从解析子 Promise 与返回值 x 的关系开始，先排除直接自解析。x 为普通值时成功交付；为对象或函数时只读取一次 then，getter 抛错就拒绝，非函数 then 则仍把 x 作为普通值交付。可调用 then 必须以 x 为接收者调用，并进入带首次通知保护的采用过程。这里讲 A+ 的互操作核心，不规定原生 Promise 的全部构造器、微任务和组合器行为；旧手写代码也需要逐项检查，图本身不证明它已经通过官方测试。

一个不是原生 Promise 的对象，只要有 then，为什么 await 就能等待？前置是 resolve 采用。本课解释 thenable 这个结构协议，连接不同库与原生实现，也指出读取任意对象并不总是无副作用。

## 协议看能力而不是类名

thenable 通常指具有可调用 then 属性的对象或函数。它不必继承 Promise，不必有 catch，也不必有内部状态字段。原生 Promise 解析和 A+ 解析都会按规定处理它，使不同实现的异步结果可以互操作。

因此只用 instanceof Promise 判断可等待对象是不完整的，来自其他 realm 或自定义库的结果可能不满足。反过来，仅检测到 then 也不能证明它行为良好：可能重复通知、抛错、一直不通知，或通知另一个 thenable。解析算法正是为了规范这些情况。

## 实验：最小协议与接收者

保存为 thenable.mjs，运行 node thenable.mjs：

```js
const input = {
  value: 6,
  then(resolve) {
    console.log('same receiver:', this === input);
    resolve(this.value);
  },
};
console.log(input instanceof Promise);
console.log(await input);
const ordinary = { then: 123, title: '普通对象' };
console.log((await Promise.resolve(ordinary)) === ordinary);
const callable = function () {};
callable.then = resolve => resolve('函数也可作为thenable');
console.log(await callable);
```

输出 false、same receiver: true、6、true、函数也可作为thenable。非函数 then 被当普通属性，不需要调用；函数对象也能提供协议。then 应以原对象为接收者调用，否则依赖 this 的外部实现会失败。

## getter与调用是两个执行阶段

then 不一定是普通方法，还可以是 getter。解析先读取一次，读取可能抛异常；读取结果可调用时才继续采用。重复读取可能拿到不同函数，或者重复副作用，因此规范要求缓存读出的值。

业务输入若是普通 JSON，函数通常不会来自解析数据，但程序仍可能把第三方对象直接传入。访问属性就有潜在代码执行，不能说“我还没有调用函数所以安全”。Promise 互操作解决完成语义，不提供不可信代码隔离。

## 只认首次通知

恶意或有 bug 的 thenable 可能先成功再失败，或者重复成功。解析必须只接受首次通知；若首次成功值还是 thenable，要继续解析它。首次通知后抛错也不能推翻已有方向。尚未通知就抛错，则应拒绝。

这是一种防御式协议适配，不代表所有错误被修复。对象永远不通知，结果就可能永远 pending；对象制造无限采用环，可能持续占用资源。应用需要截止时间、可信插件边界或隔离环境，不能仅依赖解析算法保证所有工作结束。

## 重复await是否重复调用

原始 thenable 每次被独立采用，都可能再次调用 then，因为它不一定有缓存状态。原生 Promise 则通常表示同一已启动结果，多次 then 不重跑执行器。若一个 thenable 的 then 会发请求，多次 await 它可能重复工作。

需要复用时先用 Promise.resolve 包装一次并保存结果，再多处消费。也要定义失败缓存是否过期、是否允许重新启动。协议兼容与工作幂等是两个问题，不能因为 await 写法相同，就以为底层只会执行一次。

## A+如何限定互操作

Promises A+ 不规定构造器，所以测试对象只要提供合规 then 就能参与。适配器暴露 deferred，让测试驱动完成；具体状态存储与调度方式由实现决定，但处理器与解析行为要符合协议。

ES 原生 Promise 在此基础上还有构造、静态方法、微任务任务、子类与宿主诊断等。教学类通过 A+，也不能自动宣称静态 all 或 finally 通过全部 ES 要求。课程最后会运行官方测试，并单独报告额外项目测试。

## 协议对象也需要所有者

某些 SDK 返回 thenable 并在 then 中延迟启动实际请求，这与已经启动的原生 Promise 不同。消费方若反复 await 原对象，可能重复副作用；适配一次并缓存可固定结果，但失败缓存和取消归属仍需设计。

如果接口文档没有说明 then 是否幂等，不应凭 await 外观推断。把可信适配层放在边界，向内部提供稳定原生 Promise 与有限数据，能减少每个业务消费者都要理解异构对象的负担。协议兼容使组合可能，接口设计让组合可维护。

## 练习与验收

给 thenable 加 getter 计数，重复 await 原对象与重复 await 包装后的 Promise，比较读取和调用次数。再让 getter 抛固定 Error，确认原因身份保持。验收能写出最小 thenable，解释为什么方法接收者重要，列出一次读取、首次通知和递归采用各保护什么。

官方资料核验日 2026-12-04。[参考原文](https://promisesaplus.com/) · [阶段](./index.md) · [路线](../index.md)。

[上一课：Promise.reject：原因保持为原值](./10-reject拒绝.md) · [下一课：微任务：Promise反应何时继续](./12-微任务检查点.md)
