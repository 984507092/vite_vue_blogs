---
title: "取消：AbortController、超时和旧结果"
description: "为异步工作传递 AbortSignal，处理预取消、超时、资源清理和旧结果。"
track: javascript
stage: 03-模块与异步
order: 40
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/API/AbortController
---

# 取消：AbortController、超时和旧结果

<MechanismDiagram id="javascript-abort-deadline-lifecycle" title="取消与超时：从订阅到最终清理" />

**读图：** 左列描述任务包装器：启动前检查 signal，再注册监听与计时，在真正调用任务工厂之前再次确认取消状态。右列描述取消请求及任务合作：abort 通知不等于杀死任意 JavaScript 或回滚服务端写入。无论任务成功、失败还是取消，都只结算包装结果一次，并撤销计时与监听。旧请求即使没有被底层中止，也应由请求版本或任务身份检查阻止其覆盖当前界面。

用户改了搜索词，旧请求还在运行，晚到后覆盖新结果。取消帮助停止不再需要的工作，但必须底层API支持。前置是异步与并发；本课区分发出取消信号、操作实际结束和服务端副作用。

## Signal是协作协议

AbortController持有abort方法，signal传给操作；abort后signal记录状态与原因并触发事件。它不强杀任意JavaScript函数，CPU死循环不会因为signal变化自动停止。自定义操作应在开始和关键点检查，并清理监听与资源。

Fetch支持signal，但客户端取消不保证服务器没有完成写入。因此写操作仍需幂等与结果核对。Promise.race超时只决定外层结果，不取消底层请求，必须显式传信号或清理。

## 完整实验

保存abort.mjs，运行node abort.mjs：

```js
function wait(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return; }
    const abort = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve('done'); }, milliseconds);
    signal.addEventListener('abort', abort, { once: true });
  });
}
const controller = new AbortController();
const result = wait(100, controller.signal);
controller.abort(new DOMException('用户取消', 'AbortError'));
try { await result; } catch (error) { console.log(error.name); }
```

预期AbortError且计时器清理。监听在成功和取消两路都应释放；once只解决事件触发后，不解决操作成功后从未触发的残留。

## 超时与合并信号

超时可用专门controller与timer，结束后clearTimeout；某些环境有AbortSignal.timeout/any，使用前核对支持。用户取消和超时原因应区分，界面提供合理反馈。不要所有取消都显示服务器崩溃。

请求id仍有价值，因为取消可能来不及，或第三方不支持。更新界面前核对当前任务标识，旧结果即使返回也忽略。取消不是替代状态关联，而是减少资源浪费与不必要动作。

## 生命周期

组件卸载、路由离开、批任务停止时取消相关操作，但不要取消其他用户或其他任务共享请求。每个任务有明确controller所有权，复用已经abort的signal会立即取消新工作。创建与清理在同一生命周期管理更清楚。

## 已经取消与未来取消

操作开始先检查signal.aborted，再注册监听，避免错过已发生事件。结束后移除监听和timer，不因once就认为成功路径自动清理。重复abort通常不应重复执行清理，资源函数最好幂等。

多个消费者共享请求时，一个取消是否影响全部需明确；不要随便复用controller。超时与用户取消原因分开，界面给合理反馈，日志记录任务id而不泄露原文。

## 写操作边界

取消只控制客户端协作，服务器可能已经提交。付款、发信和创建任务用业务幂等键并核对结果，不能因为AbortError就自动重发。


## 取消后的状态

界面标已取消，后端仍可能完成，状态同步需核对而不盲目重发。新任务新controller，已经abort的signal不会复活。多个消费者共享请求时明确谁可取消底层，避免一人离开影响其他人。

自定义等待函数在成功、失败和取消都释放监听，重复清理幂等。测试预取消与中途取消，不能只测timeout一个分支。


## 取消监听也有生命周期

收到 signal 后，既要处理已经 aborted 的情况，也要注册后续通知；异步 API 完成时应移除监听。只用 once 并不足够，因为成功完成后可能永远没有 abort，闭包仍被信号持有。取消和正常完成都会经过统一清理。

取消还需要定义结果语义：用户主动离开可安静结束，系统截止时间可能要显示重试建议。signal.reason 能表达原因，但来源未必是 Error，使用前需判断。取消是协作请求，外部写入是否撤销仍由服务端契约决定，不能把本地 AbortError 当成远程事务已回滚。

## 练习与验收

测试开始前已取消、等待中取消、正常完成、超时与重复abort；监听数和timer不残留。验收说明客户端取消不能证明服务端未写入，旧结果也不能覆盖新状态。

官方核验日2026-12-04。[参考](https://developer.mozilla.org/en-US/docs/Web/API/AbortController) · [阶段](./index) · [路线](../index)。

[上一课：受限并发：任务工厂、顺序与失败策略](./39-受限并发.md) · [下一课：DOM：节点、查询、创建与安全更新](../04-浏览器与安全/41-DOM节点与更新.md)

