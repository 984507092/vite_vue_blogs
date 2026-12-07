---
title: "Worker生命周期：错误、退出、取消与清理"
description: "区分Worker任务结果、error和exit，通过超时、预取消、途中取消和克隆失败验证真正终止并等待退出，不留下活动Worker。"
track: node
stage: 09-数据与IO基础
order: 66
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/worker_threads.html
  - https://nodejs.org/docs/latest-v24.x/api/globals.html#class-abortcontroller
---

# Worker生命周期：错误、退出、取消与清理

<MechanismDiagram id="node-worker-lifecycle" title="一次 Worker 任务的完成与清理" />

**读图：** 成功路径不仅要求收到符合契约的结果，还需确认工作线程按协议退出。失败路径包含线程错误、没有结果就退出、取消和截止时间到达；这些通知可能相邻发生，所以外层只允许结算一次。失败后终止仍存活的 Worker，并等待退出、清掉计时器和监听，最后把错误交给调用者。terminate 是强制停止，不会保证线程内部的 finally 或业务补偿已经运行。

## 为什么返回一个message还不算完成

前置是 Worker 创建与 postMessage。拿到结果只说明通信完成，不说明线程和监听已经释放。工作线程如果仍有活动计时器或等待端口，Node 进程可能一直不退出。本课以下载包的 requestWorker 为例，把任务结果、线程退出和调用者取消连成完整生命周期，不讨论生产线程池或无限重试。

项目是“一次任务一条专用 Worker”的教学模型。它适合观察创建、交接与销毁，不宣称每个 HTTP 请求都应该新建线程。需要复用时进入 [高级 CPU 与任务池课](../05-高级进阶/02-Worker与CPU任务.md)，那里还要限制队列、关联多任务和处理工作者故障。

## 原理图：结果路径与清理路径合流

成功路径是创建、收到 started、收到带 taskId 的 result、Worker 关闭端口并以零退出，客户端才返回成功。异常路径包括未捕获 error、非零 exit、零 exit 却没有结果、发送时 DataCloneError、调用者 abort 和截止 timer。所有失败最终进入同一个 finally：清 timer、移除取消监听，必要时 terminate，并等待 exit，再移除消息和错误监听。

图中需要把“退出码零”与“业务成功”分开。一个 Worker 可以正常结束却从未给出结果，这对当前一次请求协议仍是失败。反过来，已经发出结果但随后异常退出，也不能直接当可靠完成；本实现等待结果和退出共同满足。

## 文件如何分工

src/message-worker.js 只处理固定操作。inspect 和 buffer 返回结构化结果并关闭 parentPort；throw 故意抛出异常；exit 在返回结果前退出；wait 保留计时器，等待父线程取消或超时。这些失败分支只用于可控实验，没有开放任意脚本执行。

src/worker-client.js 创建 Worker、分配 taskId、登记 message/error/exit，校验关联，保存结果，但到 exit 才决定正常成功。它为 error 与取消保留拒绝原因，finally 在必要时 await worker.terminate()，再等退出记录。直到清理完，调用者的 await 才结束；不是先拒绝后把残留线程丢在后台。

## 可运行取消与错误实验

[下载 node-foundations](/learning/node-foundations.zip)，进入项目根目录。下面保存为 worker-stop.mjs，运行 node worker-stop.mjs：

```js
import assert from 'node:assert/strict';
import { requestWorker } from './src/worker-client.js';

const controller = new AbortController();
const reason = new Error('用户不再需要');
const task = requestWorker({ operation: 'wait' }, {
  signal: controller.signal,
  onStarted() { controller.abort(reason); },
});
await assert.rejects(task, error => error === reason);
await assert.rejects(requestWorker({ operation: 'throw' }), /deliberate worker failure/);
await assert.rejects(requestWorker({ operation: 'exit' }), /without a result/);
await assert.rejects(requestWorker({ operation: 'wait' }, { timeoutMs: 100 }),
  error => error.name === 'TimeoutError');
console.log('取消、错误、空结果退出、截止均已结束');
```

预期输出最后一行并且进程自行结束。onStarted 由真实 Worker 消息触发，避免假定几十毫秒后线程一定加载完。timeout 的触发时间受事件循环调度影响，测试不承诺精确一百毫秒；验证的是原因、退出和资源结束。预先 aborted 的 signal 还会在创建前被检查，不应白白启动工作者。

## error与exit不能只监听一个

Worker 未捕获异常会触发 error，并导致线程终止；exit 是最终生命周期事件，携带退出码。只监听 message 会让失败永远等待，只监听非零 exit 会漏掉零退出无结果。客户端同时记录错误原因与退出完成，避免用普通“退出了”覆盖最初异常。

postMessage 本身也可能同步抛 DataCloneError，此时 Worker 已经创建。把发送放入受 finally 保护的范围，才能在克隆失败后终止它。函数、连接和某些宿主对象不适合普通消息；传递有限数据和验证后的字段，错误更容易被解释。

## 取消消息并非总能中断计算

若 Worker 正执行一个很长的同步循环，它的消息回调没有机会立刻处理新的取消消息。可协作分块检查，或在专用 Worker 模型中由父线程 terminate。后者会停止线程，但线程内部 finally 不保证完整执行，不能让它承担必须提交的事务或关键外部清理。

所以本项目只传普通数据与自有缓冲，不把不可中断写入当安全可取消任务。terminate 的 Promise 需要等待，不能调用后就宣称资源已释放。unref 只是改变对进程存活的引用关系，不等于停止工作，本实验不靠它掩盖泄漏。

## 怎样证明没有漏掉Worker

npm run worker:lifecycle 依次运行成功、异常、无结果退出、取消、超时和克隆失败，输出六个状态后自然退出。npm test 的独立子进程测试给这个命令设置有界等待：若残留带活动 interval 的 Worker，子进程不会按时退出，测试会失败。默认测试还分别检查预取消和实际 started 后取消。

这比只在控制台打印“已取消”更有意义。测试结果只覆盖当前这些可控路径，不证明任意插件或云服务都能安全终止。练习制造错误 taskId，确认客户端拒绝而不把别的任务当本次结果；再解释如果改成共享线程池，为什么不能为一个请求随意终止承载其他任务的 Worker。验收必须包含原因、是否退出、谁拥有资源和何时能安全返回。

官方资料核验日 2026-12-04。[Node Worker文档](https://nodejs.org/docs/latest-v24.x/api/worker_threads.html)。

[上一课](./22-Worker创建与通信.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](../08-引擎与底层/01-V8执行与JIT.md)
