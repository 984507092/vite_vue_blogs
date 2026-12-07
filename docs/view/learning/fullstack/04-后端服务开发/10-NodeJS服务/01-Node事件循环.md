---
title: "Node事件循环"
description: "理解事件循环、异步 I/O、计时器和阻塞，为后端请求设置执行预算。"
track: fullstack
stage: "04-后端服务开发"
order: 1
date: 2026-12-07
sources:
  - "https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick"
  - "https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop"
---

# Node事件循环

## 目标与前置

事件循环协调 Node.js 的回调执行，让一个 JavaScript 执行线程可以处理许多并发 I/O。先理解进程、线程和 Promise，再分析服务端为什么没有同步读文件仍会卡住。准备 Node.js，下面故意阻塞本地进程几十毫秒，仅用于学习。

<MechanismDiagram id="fullstack-node-concurrent-io" title="Node.js：多个 I/O 等待，一个主线程执行回调" />

**读图：** 先沿左列观察主线程：请求代码发起I/O后让出执行机会；右侧网络就绪和部分文件、加密等线程池工作可以与其他等待重叠，完成后只产生就绪通知。主线程必须先结束当前同步调用栈，才能在合适调度点执行回调。虚线是通知，不是工作线程直接调用用户JavaScript。Promise微任务与nextTick也需要调度检查，不能把这张职责图读成精确阶段顺序。

## 等待和计算要分开

网络 I/O 常由操作系统通知完成，部分文件、加密等工作由运行时线程池处理，完成后再安排 JavaScript 回调。事件循环有计时器、poll、check 等阶段，还要协调微任务。异步操作结束不等于回调马上执行，当前执行栈及其他队列工作可能仍在前面。

setTimeout 的延迟是最早满足调度条件的阈值，不是精确定时承诺。setImmediate 与零延迟计时器的先后受调用上下文影响，不能凭顶层小实验写出永远成立的口诀。Node 版本对底层调度也有变化，业务契约应避免依赖偶然顺序。

async 函数里的同步循环仍占据主线程。大量 JSON 解析、复杂正则、数组排序和序列化都可能阻塞；等待数据库的代码不多，并不证明请求成本低。

<MechanismDiagram id="fullstack-node-timer-timeline" title="计时器时间线：10ms 阈值不能抢占 60ms 同步计算" />

**读图：** 左列表示文章中的同步忙循环：登记10ms计时器后持续计算约60ms；在此期间即使计时器阈值已满足，也不能抢占正在运行的JavaScript。直到同步循环结束、打印同步日志并交回调度机会，计时器回调才可能执行。右列用非阻塞等待作对照：等待期间执行线程空闲，可以处理其它可运行回调。时间只是示意，实际输出不保证恰好60ms；零延迟timer与setImmediate的先后还依上下文和Node版本而定。

## 观察计时器被拖延

保存为 loop.mjs，使用 Node.js 运行：

~~~javascript
const start = performance.now();
setTimeout(() => {
  console.log("timer after", Math.round(performance.now() - start), "ms");
}, 10);
const until = performance.now() + 60;
while (performance.now() < until) {
  // 故意占据执行线程；真实请求中不要这样等待。
}
console.log("sync work done");
~~~

预期先打印 sync work done，计时器报告约 60ms 或更多，而不是 10ms。准确数值受负载影响。计时器已满足阈值，但同步循环结束前无法执行回调；因此一个昂贵请求能让其他很小的健康检查一起变慢。

把循环放入 Promise.resolve().then(...) 只改变排队位置，不减少计算，也不提供并行。拆成小批次可以改善公平性，重计算则可转入 Worker 池或独立任务服务，但仍需容量限制。

## 预算、背压与运行观测

每条请求都应限制输入大小、远程超时和计算量。背压表示下游处理不过来时，上游减缓生产速度；文件流比先把整个文件读成 Buffer 更容易控制峰值内存，但必须传播错误和取消。无限队列只是把过载变成更晚的超时。

连接池、线程池和 Worker 池都有容量。并发从 10 提高到 1000，可能让数据库等待更久、内存更高。应同时观察吞吐量、请求延迟、事件循环延迟、CPU 和队列长度，再决定限流、限制并发或增加并行。

WorkspaceHub 的普通查询可以在请求内完成，大文件文本提取更适合创建作业，返回状态后由后台执行。异步作业需要明确状态、重试与结果归属，并不是把工作放到后台就无需管理。

<MechanismDiagram id="fullstack-node-backpressure-budget" title="背压与预算：让上游跟上有限的下游能力" />

**读图：** 上半图从数据生产开始，经有限缓冲交给下游；write返回false表示本块已被接收、暂时不要继续提交新块，等待drain后才能恢复生产，不能把false当失败并重发本块。下半图先限制输入、耗时、在途并发与排队长度，再按成本决定请求内完成，还是保存有归属和状态的后台作业。两条路径都要观察延迟、队列长度与资源占用；放到后台只改变等待方式，不会创造无限处理能力。

## 练习与验收

把阻塞改为 20、100ms，记录计时器延迟趋势；再用非阻塞计时器等待同样时间，说明为何主线程能处理其他回调。验收时列出三类同步重活，为其中一类提出可测量的限制方案。

## 官方参考

[事件循环](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick) 解释阶段；[不要阻塞事件循环](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop) 介绍请求成本。

[返回 Node.js 路线](./index.md) · [返回全栈课程](../../index.md)
