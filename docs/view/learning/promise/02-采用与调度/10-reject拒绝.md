---
title: "Promise.reject：原因保持为原值"
description: "拒绝不采用thenable，实验任意原因、异步错误所有权与稳定失败接口。"
track: promise
stage: 02-采用与调度
order: 10
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/reject
---

# Promise.reject：原因保持为原值

拒绝一个 thenable，会不会等待它再决定原因？前置是 Promise.resolve 的采用机制。本课专门解释 reject 的不对称语义，目标是保留原始原因并建立清楚失败接口，而不是把拒绝误解为“成功值加一个错误标签”。

## reject直接保存原因

Promise.reject(reason) 创建拒绝结果，reason 按原值保存，不执行 Promise Resolution Procedure 去采用它。原因即使是一个成功 Promise，外层仍拒绝，拒绝内容就是那个 Promise 对象。原生 Promise.reject 通常总创建新实例，不像同构 Promise.resolve 那样可能返回原对象。

这在错误传播中很重要：成功值要允许与其他异步实现组合，拒绝原因则应保持来源信息。若 reject 也递归采用，就会使“原因恰好有 then 属性”的对象改变最终成功失败，破坏失败通道的稳定性。

## 实验：拒绝不会调用then

保存为 reject.mjs，运行 node reject.mjs：

```js
let calls = 0;
const reason = { then(resolve) { calls += 1; resolve('ignored'); } };
const failure = Promise.reject(reason);
try {
  await failure;
} catch (error) {
  console.log(error === reason);
}
console.log('then calls:', calls);
const other = Promise.reject(reason);
console.log(other === failure);
await other.catch(() => {});
try {
  await Promise.reject(0);
} catch (error) {
  console.log('zero reason:', error);
}
```

输出 true、then calls: 0、false、zero reason: 0。reason 可以是对象或零，不能用 if (error) 判断是否发生拒绝。await 捕获的是原值，不会自动转成 Error。后续业务应明确标准化错误，而不是假设 message 永远存在。

## Error是推荐接口，不是语言限制

Error 通常携带 message、name 与堆栈信息，适合诊断；cause 可以保留包装关系。标准允许任意拒绝原因，第三方代码也可能给字符串、null 或普通对象。捕获时先识别结构，避免处理异常时又因 error.message 访问失败。

公共接口可以约定自定义 Error 类或稳定错误码。跨进程 JSON 不会保留原型，应重新解析并映射。日志输出也需限制敏感信息与嵌套深度；错误对象中可能包含令牌、路径或用户内容，不能全量回显给终端或页面。

## throw与reject的上下文

在 then 处理器中 throw reason 会拒绝子链；直接 return Promise.reject(reason) 最终也会拒绝，但额外采用可影响具体调度。普通同步函数中的 throw 是同步异常，而不是自动产生 Promise。async 函数抛错则由其返回 Promise 表达。

执行器中可以调用 reject 后 return，避免继续做副作用；reject 本身不停止当前函数。首次拒绝后同步代码仍执行，只是后续 resolve/reject 不能改变结果。不要把“结果已失败”当成“工作已经停止”，资源与外部请求仍要清理。

## 创建拒绝后要尽快建立所有者

提前创建多个拒绝 Promise，过很久才等待，可能触发宿主未处理拒绝报告。若要延迟启动失败工作，使用函数工厂；若已有任务，立即加入组合或登记处理器。不要为了避免报告简单 catch(() => {})，除非确实声明该错误由本层完全处理。

静态 reject 适合在必须返回 Promise 的普通函数中快速表达失败。但 async 函数里直接 throw 往往更清楚；同步校验接口则可以同步 throw。选择应保持调用者契约稳定，不盲目追求所有路径都写同一种语法。

## 测试拒绝的身份与类型

有意义的测试既检查拒绝发生，也检查原因。包装错误要断言 cause，透传则可断言同一对象身份。只断言“有错误”会漏掉错误来源被替换，甚至把超时误认为预期业务失败。

对非 Error 原因也测试，例如零和 null，以发现真值判断 bug。官方 A+ 套件就包含多种任意原因；项目单测另验证 getter 异常和自解析 TypeError。类型工具可以约束自家接口，但无法让外部任意 JavaScript 自动遵守。

## 练习与验收

比较 Promise.resolve(reason) 与 Promise.reject(reason) 对同一个 thenable 的行为，记录调用次数。设计 normalizeError 只为不符合自家约定的原因增加上下文，同时保留原值为 cause。验收能说明拒绝为何不采用、为什么零也是合法原因，并能指出 reject 不会取消其他工作。

官方资料核验日 2026-12-04。[参考原文](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/reject) · [阶段](./index.md) · [路线](../index.md)。

[上一课：Promise.resolve：采用结果与身份](./09-resolve同化.md) · [下一课：thenable：不同异步实现如何互操作](./11-thenable协议.md)
