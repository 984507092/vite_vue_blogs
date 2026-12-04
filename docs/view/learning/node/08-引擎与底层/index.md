---
title: 引擎与底层
description: 分清 V8 的代码执行、libuv 的事件通知与共享线程池，再用可运行实验检验机制。
track: node
stage: 08-引擎与底层
order: 8
date: 2026-12-04
---

# 引擎与底层

前置是 [事件循环与阻塞](../01-环境与基础/05-事件循环与阻塞.md)、[Worker 与 CPU 任务](../05-高级进阶/02-Worker与CPU任务.md)和[性能诊断](../07-运行时与诊断/index.md)。先认识执行 JavaScript 的 V8，再认识组织异步 I/O 的 libuv，不把“异步”“多线程”“JIT”混成一个性能开关。

1. [V8 执行与 JIT：从字节码到优化与去优化](./01-V8执行与JIT.md)
2. [libuv 与线程池：文件、网络和 DNS 的不同路径](./02-libuv与线程池.md)

实验在下载的 [Node 项目](/learning/node-notes-api.zip) 内 `labs/runtime/`，Node 24，无第三方依赖。运行 `node --test runtime.test.mjs`；耗时与优化日志只作观察，测试验证语义和完成状态，不承诺某机器必然更快。

完成后能解释 CPU 代码为什么仍会阻塞、增加线程池为何不能加速普通网络等待、类型变化与去优化是什么关系。

[上一阶段：数据与IO基础](../09-数据与IO基础/index.md) · [路线总览](../index.md) · [从本阶段第一课开始](./01-V8执行与JIT.md) · [下一阶段：核心能力](../02-核心能力/index.md)
