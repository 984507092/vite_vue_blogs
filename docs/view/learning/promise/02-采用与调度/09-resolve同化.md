---
title: "Promise.resolve：采用结果与身份"
description: "理解resolve不是强制成功，区分普通值、原生Promise、thenable与子类边界。"
track: promise
stage: 02-采用与调度
order: 9
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/resolve
---

# Promise.resolve：采用结果与身份

<MechanismDiagram id="promise-resolution-read-once" title="A+解析：身份、类型与一次性读取then" />

**读图：** 图从解析子 Promise 与返回值 x 的关系开始，先排除直接自解析。x 为普通值时成功交付；为对象或函数时只读取一次 then，getter 抛错就拒绝，非函数 then 则仍把 x 作为普通值交付。可调用 then 必须以 x 为接收者调用，并进入带首次通知保护的采用过程。这里讲 A+ 的互操作核心，不规定原生 Promise 的全部构造器、微任务和组合器行为；旧手写代码也需要逐项检查，图本身不证明它已经通过官方测试。

Promise.resolve(value) 是把结果接入 Promise 协议的入口，不是“无论输入如何都成功”。前置是状态、命运与链值传递。本课区分普通值、同构原生 Promise 与 thenable，解释身份检查以及解析过程中可能发生的副作用。

## 三类输入得到不同处理

普通数值、字符串和没有可调用 then 的对象，会作为成功值。若传入同一构造器的原生 Promise，Promise.resolve 通常直接返回它，避免多包一层；子类或其他构造器的实例可能需要包装。不能把 instanceof 当作规范唯一判断，构造器身份也参与语义。

若输入是 thenable，就读取 then 并采用最终结果。对方拒绝时，返回值也拒绝；对方一直等待，返回值也等待。因此 resolve 是解析和采用，不是“强制把拒绝改成功”。需要恢复失败，应使用 catch 返回业务恢复值。

## 实验：值、身份与拒绝采用

保存为 resolve.mjs，运行 node resolve.mjs：

```js
const object = { title: '课程' };
console.log((await Promise.resolve(object)) === object);
const native = Promise.resolve(3);
console.log(Promise.resolve(native) === native);
class ChildPromise extends Promise {}
const child = ChildPromise.resolve(4);
console.log(Promise.resolve(child) === child);
const reason = new Error('来自输入');
try {
  await Promise.resolve(Promise.reject(reason));
} catch (error) {
  console.log(error === reason);
}
console.log(await Promise.resolve({ then(done) { done(8); } }));
```

预期 true、true、false、true、8。对象没有深复制，构造器不同的实例可能被包装，拒绝原因仍是同一对象。类继承只用于观察身份，不代表项目教学实现支持原生全部子类机制。

## 读取then是同步可执行行为

原生 resolve 对对象会读取 then，getter 可以立即执行或抛错。若拿到函数，调用该 then 的采用过程会通过规范任务安排；这与用户 then 反应又是不同层。只说“所有 Promise 都异步”会遗漏属性读取与构造执行器的同步部分。

保存为 resolve-order.mjs，运行 node resolve-order.mjs：

```js
const events = [];
const input = {
  get then() {
    events.push('get then');
    return done => { events.push('call then'); done(1); };
  },
};
const result = Promise.resolve(input);
events.push('after resolve');
await result.then(() => events.push('reaction'));
console.log(events.join(' -> '));
```

预期 get then -> after resolve -> call then -> reaction。 getter 抛错时，通常得到拒绝的 Promise，不是让调用者在 resolve 外同步接到该 getter 异常；但某些构造器相关访问还有独立规范细节。课程主要针对标准 Promise 的常规入口，异常宿主或被修改的内建需要另审查。

## 包装同步抛错要放对位置

Promise.resolve(dangerous()) 会先执行 dangerous，再把返回值传入 resolve。如果 dangerous 同步抛错，resolve 尚未被调用，它不能捕获。要建立异步错误边界，可用 Promise.resolve().then(() => dangerous())，或在 async 函数里直接调用并由其返回 Promise 表达失败。

这不表示应把所有同步函数改成微任务。同步校验可同步抛错，异步工作可承诺返回拒绝，关键是接口明确。若同一函数有时同步 throw、有时返回拒绝，消费者需要额外处理；设计统一契约会更容易使用。

## 采用不会深入对象字段

Promise.resolve({ task: rejectedPromise }) 成功值是外层普通对象，不会递归等待 task 字段。解析协议只看直接值的 then，不遍历任意对象图。要等待多个字段，显式提取并用 all 组合。

这也影响安全：JSON 数据通常不会含执行函数，但任意第三方对象的 then getter 可以做副作用。校验工具若接收不可信可执行对象，单纯 typeof 不会让访问变安全。输入边界应尽量使用有限解析数据，不把 Promise 同化当安全隔离。

## 工程中的合理使用

统一适配“可能同步值也可能异步值”的受信任插件时，resolve 有价值；同一任务重用也可以避免重复启动。但缓存拒绝 Promise 可能使之后重试一直失败，应定义失效。新一轮工作应重新调用工厂，而不是对旧拒绝反复 resolve。

自定义类的静态 resolve 若只使用 instanceof，不能声称完整实现原生构造器与 species 行为。本路线项目通过 A+ 证明 then 互操作，组合器和静态入口另有项目测试，证据范围始终区分。

## resolve与执行工厂的分界

保存 resolve-factory.mjs，运行 node resolve-factory.mjs。下面两个写法捕获同步异常的位置不同：

```js
function parse() { throw new Error('同步解析失败'); }
try {
  const result = Promise.resolve(parse());
  await result;
} catch (error) {
  console.log('外层捕获:', error.message);
}
const result = Promise.resolve().then(parse);
try { await result; }
catch (error) { console.log('拒绝捕获:', error.message); }
```

两处最终都打印失败，但第一处 parse 在调用 resolve 前就执行，第二处位于 then 的处理器边界。若函数接口承诺永远返回 Promise，使用第二种或 async 更统一；若函数本来同步，第一种不必强行改造。

测试不能仅比较最后 message 相同，还应检查调用方是否立即拿到 Promise、错误是否同步抛出，以及在调用后能否完成初始化。采用语义与任务启动的边界决定重试、缓存和限并发。Promise.resolve 不会推迟参数表达式的执行，也不会复制它可能造成的副作用；这条顺序在任何语法糖之外都成立。

## 不要依赖修改过的内建对象

原生 Promise.resolve 的描述假定标准构造器与常规对象。程序可以修改 constructor、then 或全局 Promise，导致额外 getter 和异常；库若依赖这些扩展点，需要按完整 ES 行为测试。本课程不把任意篡改内建后的现象当入门默认。

生产中避免修改全局 Promise 来替换教学类。独立导入 CoursePromise 让实验边界可控，也避免宿主 API、框架和第三方库被无意影响。通过 A+ 不表示这种全局替换可安全进行。

## 练习与验收

把 then getter 改成抛错，确认 await 收到同一原因。再比较 Promise.resolve(throwing()) 与 Promise.resolve().then(throwing)，分别在正确边界捕获。验收能解释输入分支、身份与调用时序，说明 resolve 拒绝值为何仍拒绝，并知道它不会递归等待普通对象所有属性。

官方资料核验日 2026-12-04。[参考原文](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/resolve) · [阶段](./index.md) · [路线](../index.md)。

[上一课：finally：等待清理并保留原结果](../01-结果与链/08-finally清理.md) · [下一课：Promise.reject：原因保持为原值](./10-reject拒绝.md)
