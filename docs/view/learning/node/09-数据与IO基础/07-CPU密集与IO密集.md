---
title: "CPU 密集与 I/O 密集：先找任务真正消耗什么"
description: "拆分读取、解析和计算，按资源瓶颈选择异步、流或Worker。"
track: "Node.js"
stage: "09-数据与IO基础"
order: 50
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/perf_hooks.html
---

# CPU 密集与 I/O 密集：先找任务真正消耗什么

<MechanismDiagram id="node-runtime" title="Node 主线程与异步工作的分工" />

**读图：** 从入口沿左侧看：同步 JavaScript 必须先让出调用栈，宿主才有机会执行后续检查点和已就绪的回调。右侧表示文件等线程池工作或网络就绪通知，不表示把任意 JavaScript 回调丢进线程池。V8 负责执行语言，libuv 与操作系统负责不同 I/O 路径；主线程中长时间计算会推迟其他回调，即使服务已经使用异步 API。

## 目标与前置

前置同步异步和线程模型。CPU密集任务主要在计算，I/O密集任务主要在等待设备或网络；这是工作负载特征，不是文件扩展名或函数有没有async。一次读取后解析巨型JSON，前段是I/O，后段可能CPU与内存密集，不能给整个接口贴一个标签就停止分析。

分类用于选工具：异步I/O让等待不独占JS线程，流限制数据积累并协调速度，Worker让重JS计算移出请求线程，数据库索引减少无谓扫描。它们各解不同问题，一个复杂系统常同时需要。先测阶段，再决定，不把所有慢接口都改线程。

## 可运行阶段观察

保存workload.mjs：

```js
import {setTimeout as delay} from 'node:timers/promises';
function calculate(maximum){
  let total=0;
  for(let value=1;value<=maximum;value+=1)total+=Math.sqrt(value);
  return total;
}
let started=performance.now();
await delay(60);
console.log('等待阶段ms',Math.round(performance.now()-started));
started=performance.now();
const result=calculate(2000000);
console.log('计算阶段ms',Math.round(performance.now()-started),Number.isFinite(result));
const text=JSON.stringify(Array.from({length:10000},(_,id)=>({id,title:'note'})));
started=performance.now();
const rows=JSON.parse(text);
console.log('解析阶段ms',Math.round(performance.now()-started),'条数',rows.length);
```

预期有等待、计算和解析三份时间，结果有限且一万条。不同机器耗时不同，不断言计算一定比等待长。计时函数只是模拟外部等待，不冒充真实磁盘性能；它让你把“没有占CPU也很慢”和“正在忙计算”区分。

## 服务器里怎样影响其他人

同步CPU阶段占当前线程，其他请求回调延后，表现为所有人同时卡。I/O等待期间线程可处理其他请求，但连接、线程池和外部配额仍有限，过多并发会排队。CPU低不代表容量无限，可能系统正在等数据库；CPU高也不必然是算法坏，可能输入过大或回收频繁。

流式读取大文件避免一次性全量字节，但每块里若做昂贵同步转换仍会卡；Worker改善主线程响应，却有复制与调度成本。缓存可减少工作，但键和失效要正确，尤其不能跨用户泄露。优化不应破坏权限或数据一致性。

## 选择策略的推导

先问能否减少工作：限制输入、只投影必要字段、使用索引、避免重复解析。再问能否改变流动方式：分块和背压。最后问是否需要并行或隔离：有界Worker池、独立进程。盲目增加并发常只是把更多请求堆到相同瓶颈。

测量包括中位、尾延迟、错误、内存与排队，不只最快一次。固定输入与负载对照，预热与缓存可能影响结果。课程微实验只教机制，不从一次几毫秒输出宣称生产高并发。

## 练习与验收

把解析样本放大但保持可控，观察时间和内存，再改按小批处理；把计算移到基础项目Worker，比较总耗时和主线程可响应性。用两个指标说明，不能把“别的请求不卡”误写成“计算必然更快”。

验收能逐段标CPU、等待与资源容量，给每个选择说明理由，并指出样本局限。会分类的目的不是背两个词，而是避免用错误工具修一个真实瓶颈。

## 两个指标可能朝不同方向变化

把计算移到Worker后，调用方总等待可能略长，因为多了启动和复制；其他请求却能及时响应，服务尾延迟改善。若只看单任务时间就说方案失败，会忽略隔离收益；若只看主线程空闲就说总吞吐提高，也会忽略CPU总成本。明确优化目标，分别记录端到端耗时与同进程轻请求延迟。

大量I/O并发也类似：一项等待没占JS，不代表远端数据库有无限连接。超过容量后等待上升、超时增多，更多重试再放大故障。限流、队列、连接池与总截止帮助保持有界，不只是性能优化。任务输入大小与结果保留也要限制，避免等待期间占满内存。

练习给一个混合用例分配预算，例如读文件、解析、筛选、输出各多少可接受时间，实际测量后找最大项。先减少工作，再评估隔离；不能凭“看起来像I/O”跳过CPU分析。

## 继续学习

[上一课](./06-JS线程与线程池和Worker.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](./08-数组数据处理.md)

