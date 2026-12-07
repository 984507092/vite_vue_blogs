---
title: "catch：恢复、转换与重新抛出"
description: "设计可观察的错误策略，保留cause和错误身份，避免把失败伪装成空数据。"
track: promise
stage: 01-结果与链
order: 7
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/catch
---

# catch：恢复、转换与重新抛出

<MechanismDiagram id="promise-child-chain-resolution" title="Promise 链：回调结果决定新子链" />

**读图：** 调用 then 会立即返回新子链，上游结算后再异步运行对应处理器。处理器返回普通值使子链成功，返回 Promise 或 thenable 则采用最终结果，抛错则拒绝子链。下游继续处理这个新结果，不会把上游改写。图中的三条分支按回调实际结果选择，缺失处理器则透传原值或原拒绝原因。

捕获错误后返回空列表，是恢复还是隐藏故障？前置是错误穿透。本课把 catch 看成一次结果转换：它可以恢复、换错误或继续拒绝。选择哪种行为要由业务契约决定，不能只为了控制台没有红字。

## catch是拒绝处理器的简写

promise.catch(handler) 等价于 promise.then(undefined, handler) 的常规使用形式。上游成功时值透传，拒绝时运行 handler。handler 返回普通值，下游变成成功；返回 Promise，采用其结果；抛错，下游拒绝。catch 不是让原 Promise 状态变回成功，而是产生一个新结果。

这意味着调用者在 catch 后的 then 会看到恢复值。若只是记录日志但没有 throw，函数隐式返回 undefined，等于成功恢复成 undefined。很多“失败后还提示保存成功”的问题由此产生。

## 实验：三种策略

保存为 catch.mjs，运行 node catch.mjs：

```js
const original = new Error('文件不存在');
const fallback = Promise.reject(original).catch(error => ({
  title: '默认笔记',
  recoveredFrom: error.message,
}));
console.log((await fallback).title);
try {
  await Promise.reject(original).catch(error => {
    throw new Error('配置加载失败', { cause: error });
  });
} catch (error) {
  console.log(error.message, error.cause === original);
}
try {
  await Promise.reject(original).catch(error => { throw error; });
} catch (error) {
  console.log(error === original);
}
```

输出默认笔记、配置加载失败 true、true。恢复值要符合下游期望的结构，转换错误要保留根因，重新抛出则保持同一身份。三者都合法，但语义不同。

## 哪些失败可以恢复

可选配置缺失时使用默认值，离线只读页面使用已验证缓存，都可能是合理恢复。权限失败却展示旧的敏感缓存、格式错误却当成空数据，通常不合理。先确认缓存归属、版本与用户权限，再决定能否作为成功结果。

对预期错误按稳定类型或错误码分支，未知错误继续抛出。不要按错误字符串包含某个单词判断全部策略，消息可能随语言或库版本变化。错误类可以帮助分类，但跨进程传输后不一定保留原型，需要边界解析。

## catch的位置决定责任范围

贴近一个可选步骤的 catch 可以只恢复这一步；放在整个链末尾则可能收到任何上游转换错误。若末尾统一返回默认数据，程序 bug 也被当可恢复服务失败。将错误边界与业务责任对齐，比所有链末尾都写一模一样的 catch 更清楚。

catch 中再执行日志或告警也可能失败。若这些操作会返回 Promise，需要定义是否影响主结果；不要让失败日志覆盖了最初错误，却又没有保留 cause。关键清理使用 finally，诊断记录和资源释放不要混成一个无边界回调。

## async函数的try/catch关系

async 中 await 的拒绝可由本层 try/catch 捕获；不 await 就 return 一个 Promise 时，本层同步 catch 不一定接到后续拒绝。选择错误转换层时要考虑这一点。不是任何 return await 都多余，具体实验在 async 课中展开。

某些业务喜欢返回 {ok:false,error}，这是另一种结果协议，不再使用拒绝通道表达预期失败。可以采用，但调用者要始终检查 ok；不能一半场景抛异常，一半静默返回失败对象却不给文档。课内使用拒绝接口，便于集中理解传播。

## 重试不能靠无限catch递归

catch 中再请求是新一轮工作，必须设置次数、截止时间和取消。只读请求也要考虑负载，写请求还需要幂等键。验证失败、权限拒绝或参数错误通常不该自动重试。随机等待不是所有错误的治疗方法。

若最终失败，保留最后原因与尝试上下文，确保用户知道任务没有完成。任务已被用户取消时，不能 catch 后又偷偷重启。重试策略属于外部工作流，不是 Promise 的内建语义。

## 练习与验收

写一个只对“缺少可选配置”恢复的函数，对格式错误重新抛出。故意让 catch 隐式返回 undefined，观察下游如何错误进入成功，再修复。验收需要指出每个 catch 是恢复、转换还是透传，并能解释原 Promise 与返回新链的状态区别。

官方资料核验日 2026-12-04。[参考原文](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/catch) · [阶段](./index.md) · [路线](../index.md)。

[上一课：错误穿透：拒绝属于哪条链](./06-错误穿透.md) · [下一课：finally：等待清理并保留原结果](./08-finally清理.md)
