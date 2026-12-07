---
title: "Worker 与 CPU 任务：把阻塞移出请求线程"
description: "使用worker_threads处理CPU工作，理解消息复制、任务关联、错误及容量限制。"
track: "Node.js"
stage: "05-高级进阶"
order: 26
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/worker_threads.html
---

# Worker 与 CPU 任务：把阻塞移出请求线程

<MechanismDiagram id="node-process-isolation" title="线程与进程：共享宿主不等于共享 JavaScript 对象" />

**读图：** 上半图是进程 A 的主 JavaScript 环境和 Worker，横向箭头表示显式消息；默认对象被克隆，显式共享内存还需要同步。下半图是独立进程 B，它通过管道、IPC 或网络和进程 A 通信。分组只表达执行与状态归属，不表示创建越多吞吐越高，也不表示 Worker 能当作不可信代码的安全沙箱。退出、输出和业务结果需分别确认。

## 目标和前置

前置是[主线程职责](../09-数据与IO基础/21-主线程与事件循环.md)、[Worker创建与通信](../09-数据与IO基础/22-Worker创建与通信.md)及[生命周期与清理](../09-数据与IO基础/23-Worker生命周期与取消.md)。异步文件或网络适合等待I/O，JavaScript大循环、压缩和复杂解析可能长时间占用请求线程。把函数写成async只会返回Promise，不会把计算自动迁移到另一线程。本课在会创建、发消息和等待退出之后，集中讨论真实CPU任务、任务关联与池容量，不把基础创建和性能设计混为一步。

Worker有独立JavaScript执行环境和事件循环，主线程通过消息传入输入，再接收结果。默认普通对象进行结构化克隆，不共享同一个对象引用；传输ArrayBuffer可以转移所有权，但原线程随后不能继续按原样使用。先选择清楚输入输出的数据结构，比一开始追求共享内存更适合学习。

## 一个可运行的任务

创建sum-worker.mjs：

```js
import {parentPort} from 'node:worker_threads';
parentPort.on('message',({taskId,maximum})=>{
  if(!Number.isInteger(maximum)||maximum<1||maximum>20000000){
    parentPort.postMessage({taskId,ok:false,error:'范围无效'});
    return;
  }
  let sum=0;
  for(let value=1;value<=maximum;value+=1)sum+=value;
  parentPort.postMessage({taskId,ok:true,sum});
});
```

再建worker-main.mjs：

```js
import {Worker} from 'node:worker_threads';
import {randomUUID} from 'node:crypto';

const worker=new Worker(new URL('./sum-worker.mjs',import.meta.url));
const taskId=randomUUID();
let timer;
try{
  const result=await new Promise((resolve,reject)=>{
    worker.once('error',reject);
    worker.once('exit',()=>reject(new Error('结果返回前worker退出')));
    worker.once('message',message=>{
      if(message?.taskId!==taskId)reject(new Error('任务标识不匹配'));
      else resolve(message);
    });
    timer=setTimeout(()=>reject(new Error('计算超过截止时间')),2000);
    worker.postMessage({taskId,maximum:10000000});
  });
  console.log(result);
}finally{
  clearTimeout(timer);
  await worker.terminate();
}
```

运行 `node worker-main.mjs`，预期taskId对应提交值、ok为true、sum为50000005000000。把maximum改成负数，应返回受控失败而不是继续计算。worker内部也要验证输入，不能认为来自主线程就永远正确，尤其主线程输入原本来自用户HTTP。

## 逐步理解责任分配

主线程负责分配任务标识、限制并发、等待结果和处理请求断开；worker负责执行算法并返回结构化结果。taskId用于关联，而非把“下一个message”永远当成当前请求。在单worker多任务场景，应使用Map保存待完成Promise，并按taskId分发，任务完成或失败后必须删除，否则形成内存泄漏。

上面的实验只提交一次任务，所以once(message)足够；完整服务不能照抄为每个请求都新建worker再立即终止。创建线程和加载模块有固定成本，短任务可能比主线程直接计算更慢。适合使用固定小池和有界等待队列，池大小通过CPU核数、内存和实测决定，不是越多越快。

最小例子也要处理零退出却没有结果、消息关联错误和发送失败后的线程释放。这里的finally等待terminate，不用unref掩盖仍在运行的线程。两秒是可调整的调用预算，不是算法必然完成时间，也不是精确实时保证；下载基础项目的完整生命周期测试还分别覆盖预取消、运行中取消与克隆异常。

## 错误、超时与取消的边界

worker抛异常会触发error，提前退出要让关联任务失败，不能让HTTP一直等待。计算运行中主线程取消，不会自动执行worker中的某个catch；可以用消息协作检查取消，但单个长同步循环无法及时处理新消息。选择分块检查共享取消标志，或终止专用worker，后者会丢弃该worker当前状态，必须重新建立可用实例。

若把数据库连接、请求response对象或闭包当普通消息发送，可能无法克隆。传入纯数据，结果只包含必要信息；不要把密钥、完整环境或私人笔记复制到所有worker。数据库事务和模型HTTP调用通常不该因为“并发”就塞进worker，它们更多是I/O或一致性问题。

## 调试与验收练习

先用performance.now测主线程直接计算与worker端到端耗时，观察worker不一定缩短总时长，却可让主线程继续响应其他请求。再故意让worker文件抛错，确认主线程Promise拒绝且进程退出，不是挂起。模拟同时十个请求时，写清最多几个运行、多少排队、超过容量返回什么。

练习在结果中增加count并验证最大值，再用错误taskId模拟协议异常。验收能说清Worker、Promise并发和独立进程的不同：Promise组织等待，Worker并行执行JS，进程隔离范围更大。AI聊天主要等网络，本项目不为fetch启动worker；需要解析大附件时，再用本课方法移出CPU负载并设置容量边界。

## 任务池要同时限制运行和排队

固定工作线程数只限制正在计算的任务，等待队列若无限增长仍可耗尽内存。每用户和全局可设置容量，超过时返回忙碌或拒绝，客户端有限退避；不能让用户无限提交后只看到一个永远等待的转圈。任务大小也受限，一项极大计算会长时间占一个线程。

任务标识需要在发送、结果和错误中完整关联。工作者异常时，它负责的所有未完成任务都应失败并从映射清除；重新启动线程要有退避与次数，避免错误代码导致重启风暴。任务执行是否可重试取决于副作用，纯计算通常容易，写数据库和外部请求则需要幂等。

## 复制成本与隔离范围

传大数组会产生序列化和内存复制，可能抵消计算收益。传输缓冲区可减少复制，但所有权转移后原线程不能继续按原样使用；共享缓冲区更复杂，需要同步和边界，不适合为一个小练习直接引入。先传小型纯数据，测量端到端成本，再优化。

工作线程共享进程资源范围，严重内存问题仍可能影响整个进程；独立进程提供更强隔离却成本更高。线程不是安全沙箱，不可把不可信任意代码放进去就当隔离。Agent项目不开放代码执行，避免把模型输出直接送去工作者运行。

## 正确性与可观测性练习

比较计算结果与数学手算，检查不同输入范围，不能只观察线程返回了某个数。记录等待、执行和传输三个耗时，才能知道瓶颈在哪；主线程响应变稳与总耗时变短是不同目标。小样本测试不声称生产吞吐。

练习让队列容量为三，提交五项，明确哪项被接受和拒绝；让一个工作者抛错，确认请求收到失败、映射清理且其他线程仍运行。验收能解释资源上限、任务关联、恢复与取消，知道何时无需线程。

## 继续学习

[上一课](../05-高级进阶/01-Fetch取消与超时.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../05-高级进阶/03-路由表与中间件.md)

