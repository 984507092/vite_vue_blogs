---
title: "数据与I/O基础：从概念到可运行服务"
description: "23个独立知识点补齐输入输出、执行模型、数据精度、文件HTTP以及主线程和Worker实现。"
track: "Node.js"
stage: "09-数据与IO基础"
order: 0
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/fs.html
  - https://nodejs.org/docs/latest-v24.x/api/http.html
  - https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html
---

# 数据与I/O基础：从概念到可运行服务

如果你还说不清I/O、阻塞、线程、金额精度或文件读写，先从这里开始，再回到主路线的HTTP、工程化和项目。本阶段编号09是保留已有链接后的新增位置，**学习顺序可以提前**，不要求先学完AI和高级诊断才看基础。

23个知识点逐点独立文件，每课先解释机制，再给完整运行代码、预期结果、失败对照和练习。认识名词只是第一步，重点是能追踪数据从哪里来、谁在执行、何时完成、失败后留什么状态。

## 一、执行与I/O概念

1. [IO是什么](./01-IO是什么.md)
2. [同步与异步](./02-同步与异步.md)
3. [阻塞与非阻塞](./03-阻塞与非阻塞.md)
4. [并发与并行](./04-并发与并行.md)
5. [线程与进程](./05-线程与进程.md)
6. [JS线程与线程池和Worker](./06-JS线程与线程池和Worker.md)
7. [CPU密集与IO密集](./07-CPU密集与IO密集.md)

读完线程模型后，显式连接已有[V8执行与JIT](../08-引擎与底层/01-V8执行与JIT.md)与[libuv和线程池](../08-引擎与底层/02-libuv与线程池.md)：引擎执行JavaScript，运行时和系统协调I/O，Worker另执行受控JS任务。不重复复制深课，也不把这些概念留成外链名词。

## 二、数据表示与精度

8. [数组数据处理](./08-数组数据处理.md)
9. [对象与Map建模](./09-对象与Map建模.md)
10. [二进制与文本](./10-二进制与文本.md)
11. [JSON序列化边界](./11-JSON序列化边界.md)
12. [IEEE754浮点精度](./12-IEEE754浮点精度.md)
13. [整数与BigInt精度](./13-整数与BigInt精度.md)
14. [金额与定点处理](./14-金额与定点处理.md)

## 三、文件到真实HTTP

15. [文件同步读写](./15-文件同步读写.md)
16. [文件回调读写](./16-文件回调读写.md)
17. [文件Promise读写](./17-文件Promise读写.md)
18. [流式文件读写](./18-流式文件读写.md)
19. [HTTP请求与请求体](./19-HTTP请求与请求体.md)
20. [服务与路由最小链路](./20-服务与路由最小链路.md)

## 四、主线程与Worker实现

21. [主线程：入口、事件循环与回调职责](./21-主线程与事件循环.md)
22. [Worker创建：模块隔离与message通信](./22-Worker创建与通信.md)
23. [Worker生命周期：错误、退出、取消与清理](./23-Worker生命周期与取消.md)

先把前面线程概念落实为文件与运行过程：主入口怎样加载、谁调用new Worker、哪份代码在另一JS环境执行、普通状态如何隔离。再验证postMessage结构化克隆、ArrayBuffer转移、错误与退出、预取消与途中取消。每一条启动路径都有对应退出，不靠unref或手动process.exit掩盖活动线程。

## 零依赖实验项目

[下载node-foundations](/learning/node-foundations.zip)，Node24 LTS、ES modules、零第三方运行与开发依赖。解压进入package.json目录：

```sh
npm ci
npm test
npm run demo
npm run threads
npm run main-loop
npm run worker:messages
npm run worker:lifecycle
npm start
```

17项meaningful测试保留原8项真实临时文件、流、随机端口HTTP和Worker验证，新增9项主线程、模块隔离、消息克隆/转移、错误、无结果退出、取消、超时与独立进程自然退出回归。金额从规范十进制字符串直接解析BigInt分，计算不经Number，公开结果回文本；文件模块展示基础Promise和流，不假称原子并发存储。服务默认本机3500，GET /health和POST /api/total，按Ctrl+C退出。

本阶段代码引用./src时放实验项目根，其余独立.mjs可直接运行。仓库作者用verify-lessons.mjs逐个执行所有js代码块；下载包没有Markdown时无需执行此作者校验。真实云、数据库、账号与支付均不需要，也没有被当成已实现。

## 阶段验收

解释同步异步与阻塞非阻塞的不同，区分并发与并行、JS主线程与线程池；完成数组筛选汇总和Map索引；说明JSON与数字精度边界；写读文件并正确清理；发送真实HTTP请求，核对200、400、405、404、413、415。再用真实多文件Worker确认同进程不同线程、模块计数隔离、克隆与transfer差别，证明异常和取消后线程已退出。

最后交一份可重建记录：当前版本、测试结果、精确0.30与分摊总和、文件重开内容、Worker克隆、请求状态。

[上一阶段：环境与基础](../01-环境与基础/index.md) · [路线总览](../index.md) · [从本阶段第一课开始](./01-IO是什么.md) · [下一阶段：引擎与底层](../08-引擎与底层/index.md)

