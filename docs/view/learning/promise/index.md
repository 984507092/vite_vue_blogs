---
title: Promise 与 Promises A+ 完整课程
description: 27 个独立知识点、5 个阶段，从异步结果与组合到手写实现，并实际通过官方 Promises A+ 872 项测试。
track: promise
date: 2026-12-04
sources:
  - https://promisesaplus.com/
  - https://github.com/promises-aplus/promises-tests
  - https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-promise-objects
---

# Promise 与 Promises A+ 完整课程

这条独立路线专门学习 Promise，不用 JavaScript 课程里的一篇概览代替完整机制。27 个知识点分成 5 阶段：先建立异步结果与链，再学习采用、微任务和组合控制，最后逐条阅读 A+，实现自己的类并运行官方测试。每课包含完整实验、预期结果、常见故障与练习，顺序与源码保持对应。

前置是函数、对象、错误与基本模块。可先阅读 [JavaScript 基础路线](../javascript/index.md)，理解 return、闭包和对象身份后再进入。课内语言实验默认 Node.js 22+、.mjs 入口；适配器与实现使用 .cjs，相关课文明确说明模块模式，不需要浏览器或真实 API 密钥。

## API与语法速查

这张表用于定位独立课，正文仍按前置顺序学习。`then/catch/finally` 是实例方法，`resolve/reject/all/allSettled/race/any` 是静态方法；async 与 await 则是语言语法。Promise 不是一个把这些名称混在一起的“异步函数大全”，每个接口都有自己的成功条件和错误归属。

| 入口 | 版本 | 结果与最关键的反例 |
| --- | --- | --- |
| [`promise.then(onFulfilled, onRejected)`](./01-结果与链/04-then异步.md) | ES2015 | 创建子链；回调返回值或抛错决定子链，不改写原结果；同次拒绝处理器不捕获成功处理器新抛出的错误 |
| [`promise.catch(onRejected)`](./01-结果与链/07-catch恢复.md) | ES2015 | 拒绝分支恢复或再抛；只记录而不抛会恢复为 `undefined` |
| [`promise.finally(onFinally)`](./01-结果与链/08-finally清理.md) | ES2018 | 等待清理并通常保留结果；清理抛错或拒绝会覆盖原结果 |
| [`Promise.resolve(value)`](./02-采用与调度/09-resolve同化.md) | ES2015 | 采用直接值、Promise、thenable；不会推迟参数表达式执行或递归等待对象字段 |
| [`Promise.reject(reason)`](./02-采用与调度/10-reject拒绝.md) | ES2015 | 以原值拒绝，不采用 reason 的 then；原因可以是零或 null |
| [`Promise.all(iterable)`](./03-组合与控制/14-all全部成功.md) | ES2015 | 全成功后按输入顺序交付；先失败就拒绝，但其他工作不自动取消；空输入成功为空数组 |
| [`Promise.allSettled(iterable)`](./03-组合与控制/15-allSettled收集.md) | ES2020 | 等待每项终态并交付状态记录；单项拒绝被记录，输入迭代错误仍可拒绝整体 |
| [`Promise.race(iterable)`](./03-组合与控制/16-race竞争.md) | ES2015 | 首个结算决定结果，失败同样能胜出；空输入持续 pending，超时退出不等于取消底层工作 |
| [`Promise.any(iterable)`](./03-组合与控制/17-any首个成功.md) | ES2021 | 首个成功胜出；全拒绝或空输入以 `AggregateError` 拒绝，原因按输入顺序 |
| [`async function`](./02-采用与调度/13-async与await.md) | ES2017 | 每次调用交付新原生 Promise，同步前缀仍立即执行；不会自动创建后台线程 |
| [`await expression`](./02-采用与调度/13-await运算符.md) | ES2017 | 当前 async 执行暂停，成功恢复为值、拒绝恢复为抛出；等待数组不等于等待数组成员 |

模块顶层 await 属于 ES2022，另于函数体内形式。以上原生 API 与 async/await 不全属于 Promises A+；A+ 官方测试只证明其 then 互操作协议范围。已有任务的组合、任务启动控制与协作取消也分别学习，避免看到一个 API 名称就推断它自动具备全部调度能力。

## 五个阶段

- [结果与链（8 课）](./01-结果与链/index.md)：先理解异步结果、状态与命运，再把每一次返回值和错误交给明确子链。能区分执行器与反应，找出脱链、错误恢复和异步清理的真实完成边界。
- [采用与调度（6 课）](./02-采用与调度/index.md)：从 resolve、reject 和 thenable 进入采用协议，再分别学习微任务、async 函数和 await 运算符。能预测读取和调用时机，解释任意拒绝原因，并识别等待期间的状态竞态。
- [组合与控制（6 课）](./03-组合与控制/index.md)：按业务成功条件选择组合器，使用协作取消、截止时间与并发池控制任务。能区分全成功、全结果、首结算和首成功，真正限制启动数量并清理本次资源。
- [Promises A+规范（5 课）](./04-Promises-A+规范/index.md)：独立阅读范围、2.2 与2.3，分清每一次通知、解析分支和自引用边界。能把每条要求映射到实现与反例，准确说明A+与完整ECMAScript原生Promise的差别。
- [实现与验收（2 课）](./05-实现与验收/index.md)：阅读可运行的完整 A+ 教学类，固定官方套件并保存真实验收证据。能从下载包重新安装测试依赖，复现 19 项项目与语言语义测试、872 项官方用例，并列出实现限制。

## 先运行项目

[下载 Promise A+ 实验项目](/learning/promise-aplus-lab.zip)，解压进入 promise-aplus-lab。对应仓库 examples/promise-aplus-lab，站点读者直接下载即可。实现与默认 Node 测试无第三方运行依赖；官方 A+ 套件需要安装已锁定开发依赖，首次安装需联网或可用 npm 缓存。

```sh
node --version
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run test:aplus
npm run demo
```

2026-12-04 的实际结果：Node.js 24.18.0 下，默认 19 项测试通过，其中新增 7 项验证原生 async/await 语义。此前固定 promises-aplus-tests 2.1.2 的官方套件输出 872 passing、退出码零；本次核心实现、适配器与锁文件指纹未变，未重复官方运行。两组测试范围不同，不能相加称为更多 A+ 用例；源码改变后，应重新运行相应命令。离线 demo 展示采用、组合器、限并发和超时。

## 这份实现承诺什么

CoursePromise 实现 A+ 的 then 互操作、返回值解析与异步处理器，并额外提供常用构造、catch/finally 与组合器供学习。queueMicrotask 用于反应和 thenable 采用，单测验证五千层有限链。它不替代完整原生 Promise：没有全部 species、子类和静态泛型语义、宿主未处理拒绝追踪，也不检测所有外部 thenable 环。

A+ 不规定原生构造器、微任务、all/any、async/await 或取消。通过官方测试证明的是相应协议范围。控制模块使用原生 Promise 与 AbortSignal，独立表达截止和并发；取消不能强行中断任意代码，也不能回滚远程写入。生产应用优先使用内建能力，手写用于理解和验证。

## 全部知识点


### 结果与链

1. [异步结果：为什么需要Promise](./01-结果与链/01-异步结果是什么.md)
2. [Promise状态与命运：pending不等于未决定](./01-结果与链/02-状态与命运.md)
3. [执行器：同步启动与返回值](./01-结果与链/03-执行器同步.md)
4. [then异步：注册、回调与新Promise](./01-结果与链/04-then异步.md)
5. [链值传递：return决定下游等待什么](./01-结果与链/05-链值传递.md)
6. [错误穿透：拒绝属于哪条链](./01-结果与链/06-错误穿透.md)
7. [catch：恢复、转换与重新抛出](./01-结果与链/07-catch恢复.md)
8. [finally：等待清理并保留原结果](./01-结果与链/08-finally清理.md)

### 采用与调度

9. [Promise.resolve：采用结果与身份](./02-采用与调度/09-resolve同化.md)
10. [Promise.reject：原因保持为原值](./02-采用与调度/10-reject拒绝.md)
11. [thenable：不同异步实现如何互操作](./02-采用与调度/11-thenable协议.md)
12. [微任务：Promise反应何时继续](./02-采用与调度/12-微任务检查点.md)
13. [async函数：返回契约与错误出口](./02-采用与调度/13-async与await.md)
14. [await运算符：暂停范围与依赖顺序](./02-采用与调度/13-await运算符.md)

### 组合与控制

14. [Promise.all：顺序、失败与空集合](./03-组合与控制/14-all全部成功.md)
15. [Promise.allSettled：记录每项结果](./03-组合与控制/15-allSettled收集.md)
16. [Promise.race：最早结算者](./03-组合与控制/16-race竞争.md)
17. [Promise.any：首个成功与AggregateError](./03-组合与控制/17-any首个成功.md)
18. [取消与超时：AbortSignal和截止时间](./03-组合与控制/18-取消与超时.md)
19. [受限并发：控制启动而非等待](./03-组合与控制/19-受限并发.md)

### Promises A+规范

20. [Promises A+是什么：范围与ES规范差异](./04-Promises-A+规范/20-规范范围.md)
21. [A+ 2.2：then处理器的行为契约](./04-Promises-A+规范/21-then行为2-2.md)
22. [A+ 2.3：类型分支与一次读取then](./04-Promises-A+规范/22-解析过程类型与读取.md)
23. [A+ 2.3：递归采用与首次通知](./04-Promises-A+规范/23-解析过程通知与异常.md)
24. [自引用与恶意thenable：正确性和资源边界](./04-Promises-A+规范/24-自引用与恶意thenable.md)

### 实现与验收

25. [手写A+ Promise：状态、解析与调度](./05-实现与验收/25-手写完整实现.md)
26. [官方A+测试：适配器、实跑与证据](./05-实现与验收/26-官方测试与交付.md)

## 如何学到可以独立解释

每次先写预测，再运行，再改变一个条件：遗漏 return、第二次通知、getter 抛错、返回自身、空集合和失败后在途工作。结果正确还不够，要能指出它属于哪个 Promise、谁拥有错误与清理、哪些顺序是规范保证。测试使用受控完成函数优先于随机延迟，不靠无限循环理解恶意输入。

A+ 阶段先阅读官方要求，再映射到源码。对照报告中的命令与版本复现，而不是只相信一个测试数字。最终验收应交付完整源码、适配器、lock、默认与官方两组结果、已知限制，并能说明某个错误实现为什么会被测试发现。

官方资料于 2026-12-04 通过 HTTP 核验：[Promises A+](https://promisesaplus.com/)、[官方测试仓库](https://github.com/promises-aplus/promises-tests)、[ECMAScript Promise 章节](https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-promise-objects)。API 细节还可查各课列出的 MDN 原始文档。
