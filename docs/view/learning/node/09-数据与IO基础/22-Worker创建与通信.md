---
title: "Worker创建：模块隔离与message通信"
description: "用真实父子入口文件创建Worker，验证同进程与不同JS环境、模块状态隔离、postMessage克隆及ArrayBuffer所有权转移。"
track: node
stage: 09-数据与IO基础
order: 65
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/worker_threads.html
  - https://v8.dev/docs/embed
---

# Worker创建：模块隔离与message通信

<MechanismDiagram id="node-worker-message" title="主线程与 Worker 的消息通信" />

**读图：** 左右两列属于同一个 Node 进程，但拥有各自的模块实例和 JavaScript 执行环境。主线程创建 Worker 后，用消息发送输入；普通对象按结构化克隆传递，修改副本不会直接修改主线程原对象。对可转移 ArrayBuffer 显式使用 transferList 时，所有权转移，发送端缓冲区会被分离。收到结果还要处理退出与资源回收，不能把收到一条 message 当成线程已经结束。

## 目标与文件地图

前置是上一课主线程与事件循环、ES modules 和对象身份。本课从“创建一个可执行 JavaScript 的工作线程”开始，不重复高级课的 CPU 池设计。目标是能指出谁调用 new Worker、哪个文件成为线程入口、输入怎样过去、结果怎样回来，以及普通对象为什么没有共享引用。

[下载 node-foundations](/learning/node-foundations.zip)，进入项目目录，运行 npm run worker:messages。涉及四个文件：src/worker-message-demo.js 是主线程入口；src/worker-client.js 创建并管理 Worker；src/message-worker.js 是工作线程入口；src/worker-state.js 保存一个模块级计数。两个环境都会导入计数模块，用它证明模块状态隔离，而不是只换一个 threadId 打印。

## 原理图：同一PID中的两个JavaScript环境

主入口导入 worker-client，调用 requestWorker；客户端执行 new Worker(new URL('./message-worker.js', import.meta.url))，Node 启动工作线程并加载这个入口。主线程和 Worker 在同一进程内，process.pid 相同，threadId 不同。Worker 不是另一个 node 子进程，也不是把当前函数的全部局部变量复制后继续执行。

每个 Worker 有独立的 V8 isolate、JavaScript 全局与模块实例环境，并拥有自己的事件循环。两边都导入同一 worker-state.js 文件，不意味着共享同一个 count。通常普通对象经结构化克隆交换；显式 SharedArrayBuffer 才涉及共享内存与同步规则。本课不使用共享内存，让所有权先保持清楚。

## 最小创建由两份文件完成

如果只想先看最短形式，创建 child.mjs：

```js file=child.mjs
import { parentPort, threadId } from 'node:worker_threads';
parentPort.once('message', message => {
  parentPort.postMessage({ taskId: message.taskId, threadId, answer: message.value + 1 });
  parentPort.close();
});
```

再创建 parent.mjs，执行 node parent.mjs：

```js file=parent.mjs entry
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';

const worker = new Worker(new URL('./child.mjs', import.meta.url));
const result = new Promise((resolve, reject) => {
  worker.once('error', reject);
  worker.once('exit', () => reject(new Error('结果到达前线程退出')));
  worker.once('message', resolve);
});
try {
  worker.postMessage({ taskId: 'first', value: 6 });
  const message = await result;
  assert.equal(message.taskId, 'first');
  assert.equal(message.answer, 7);
  assert.notEqual(message.threadId, 0);
  console.log(message);
} finally {
  await worker.terminate();
}
```

结果包含 first、非零线程编号和 answer 7。new URL 相对当前模块定位，不依赖终端工作目录。once(message) 只适用于这里的一次任务，多任务服务需要按 taskId 分发。此最短示例展示创建与通信，没有取消或截止时间；下载包的 requestWorker 补齐生命周期，下一课逐条讲解。

## 模块状态与对象身份实验

项目 demo 在主线程将 count 增加两次，再发送 note。Worker 导入自己的计数模块，增加一次后返回 moduleCount 1，主线程仍是 2。Worker 将收到 note 的 title 改成 worker title，主线程原 note 仍是 main title。相同源文件与相似对象内容都不构成同一内存引用。

workerData 可在构造时传初始化数据，postMessage 用于后续消息；两者都不自动传递闭包、数据库连接或 HTTP response。函数不能按普通数据克隆，会产生 DataCloneError。将模块文件作为入口，与把函数文本拼成 eval 是两种设计；本项目只加载写死路径，不让外部输入指定任意脚本。

## 克隆与transfer的差别

普通 ArrayBuffer 默认克隆，Worker 修改副本不影响发送端。传 transferList: [buffer] 时，则转移该缓冲区的所有权，发送端原 buffer 变为 detached，byteLength 为零，不能继续按原样读写。Worker 处理后再 transfer 回来，接收方获得新的可用缓冲区引用。

项目发送 [9,10]，Worker 把首字节加一，返回 [10,10]，主线程原 buffer 长度为零。transferList 指定所有权策略，数据本身仍要作为消息的一部分发送；不是只把 buffer 写在列表里就自动成为业务字段。不要拿 Buffer 池的底层缓冲随意转移，本课用独立 Uint8Array 创建精确拥有的 ArrayBuffer。

## 失败、边界与练习

线程启动有加载与内存成本，小消息计算不保证更快。Worker 与主线程同进程，某些进程资源与 libuv 池仍可能共享，普通状态隔离不能当安全沙箱。Worker 内部要校验消息，不执行任意用户代码；来源是主线程，也不表示 HTTP 用户输入天然可信。

练习先不传 transferList，确认主 buffer 仍保留原字节；再传所有权，确认原长度为零并验证返回字节。给两个连续请求检查 taskId 不同，再读主模块计数未被 Worker 改动。验收要画出四个文件的依赖、两个环境和两条消息箭头，说清哪个层次共享进程，哪个层次隔离 JavaScript 状态。

官方资料核验日 2026-12-04。[Node Worker文档](https://nodejs.org/docs/latest-v24.x/api/worker_threads.html)。

[上一课](./21-主线程与事件循环.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](./23-Worker生命周期与取消.md)
