---
title: "自引用与恶意thenable：正确性和资源边界"
description: "验证直接自解析、重复通知、异常getter与深链，并说明通用循环检测的限制。"
track: promise
stage: 04-Promises-A+规范
order: 24
date: 2026-12-04
sources:
  - https://promisesaplus.com/
---

# 自引用与恶意thenable：正确性和资源边界

<MechanismDiagram id="promise-first-notification-lock" title="首次通知锁与最终结算是两层状态" />

**读图：** 左列是某次 thenable 调用自己的 called 保护，首次成功或失败通知先占用决定权，后续通知与调用后抛错不再改写这次决定。右列说明成功通知的值还会递归采用：如果它是 pending Promise，外层仍 pending，但已经不能被同一次调用随后发出的 reject 抢走。外部构造器 resolve/reject 的首次决定锁与每层 thenable 的 called 也应分开管理，不能只用最终 state===pending 作为全部保护条件。

<MechanismDiagram id="promise-resolution-read-once" title="A+解析：身份、类型与一次性读取then" />

**读图：** 图从解析子 Promise 与返回值 x 的关系开始，先排除直接自解析。x 为普通值时成功交付；为对象或函数时只读取一次 then，getter 抛错就拒绝，非函数 then 则仍把 x 作为普通值交付。可调用 then 必须以 x 为接收者调用，并进入带首次通知保护的采用过程。这里讲 A+ 的互操作核心，不规定原生 Promise 的全部构造器、微任务和组合器行为；旧手写代码也需要逐项检查，图本身不证明它已经通过官方测试。

thenable 可以重复通知、抛错或形成循环。前置是 2.3 的分支与 called。本课将必须实现的直接自解析拒绝，与资源攻击和可选循环检测分开，目标是既不漏标准规则，也不把任意深度上限伪装成正确性。

## 必须拒绝的直接自解析

如果 Resolve(promise,x) 中 promise 与 x 是同一对象，必须用 TypeError 拒绝。最常见场景是 then 处理器返回其产生的子 Promise：子结果取决于自己，无法获得新信息。比较身份即可确定，不需要猜测时间或扫描所有对象属性。

直接自解析也可能由外部完成函数传入同一实例。构造器通常在实例赋给变量前已执行，因此要把 resolve 保存到外部，再在构造后调用，才能稳定构造这个实验。

## 可运行实验：自引用与重复通知

保存为 hostile.mjs，运行 node hostile.mjs：

```js
let resolveSelf;
const self = new Promise(resolve => { resolveSelf = resolve; });
resolveSelf(self);
try { await self; } catch (error) { console.log(error.name); }
let child;
child = Promise.resolve(1).then(() => child);
try { await child; } catch (error) { console.log(error.name); }
const noisy = {
  then(resolve, reject) {
    resolve('first');
    resolve('second');
    reject(new Error('late'));
    throw new Error('later');
  },
};
console.log(await Promise.resolve(noisy));
```

预期两次 TypeError，然后 first。重复通知和后续 throw 不应破坏首次决定。项目单测对自家类执行同样分支，官方套件也覆盖大量类似互操作输入。

## 更长循环与规范注释

两个外部 thenable 互相采用，或某对象不断通知自身，会使递归解析重新遇到输入。A+ 鼓励但不强制检测真正循环并给出 TypeError，同时明确不能凭任意深度阈值推断循环。一个一万层有限合法链应允许完成。

粗暴维护“曾见过对象”集合也可能误判：有状态 thenable 再次被调用时可能给出新的有限结果，仅重复身份并不总能证明语义上永远循环。完整策略需要谨慎定义。本项目只保证规范必需的目标直接自引用拒绝，不声称检测所有外部环。

不要把无限对象实验直接放进页面或主测试。异步采用可避免同步爆栈，但无限微任务仍可能耗尽 CPU、饿死后续任务。教程用文字与有限测试说明边界，不为了展示攻击而运行不可结束代码。

## getter本身就是可执行面

解析读取 then，Proxy 或 getter 可运行任意逻辑，包括修改状态、抛错或占用 CPU。try/catch 只能把异常变拒绝，不能撤销已做副作用，也不能中断死循环。不要把“符合 A+”当插件沙箱。

网络 JSON 通常只包含数据，但插件、脚本和同进程对象来源不同。系统若允许不可信代码，应采用真正隔离、权限限制与预算。安全边界要在调用前建立，不能期望 Promise 核心自动识别恶意意图。

## 任意原因与异常优先级

恶意对象可以 reject(0) 或 reject(null)。实现如果靠 if(reason) 判断失败，会漏掉合法拒绝。状态、是否已通知与结果值必须分开保存；错误对象不可信时，日志读取字段同样可能触发访问器。

先通知再抛错应忽略异常；getter 在通知前抛错则拒绝。测试不只用 new Error，也应包括普通值和对象身份，以确认透传未被包装。可预测协议处理不能等同于任意恶意代码都能安全执行。

## 深链与预算放在哪里

项目的异步采用单测验证五千层有限链不会同步爆栈。这个测试是有界行为证据，不是无限链的安全证明。应用可以在任务层加截止时间、总调用配额和可信插件白名单，但应明确这些策略可能中止标准允许的长期 pending。

尤其微任务风暴可能让 timer 超时无法按时运行，因此单纯 Promise.race timer 不是强制执行预算。需要在受控进程或 Worker 中处理不可信计算，并由外部监督终止。原生 Promise 同样不负责强行中断用户代码。

## 有界实验避免伤害学习环境

想理解无限链，不需要真正运行不可结束程序。可以生成固定五千层链，验证实现不会同步爆栈；用明确目标自解析验证 TypeError；用受控 pending 验证不通知时等待。这些输入都能结束或被测试管理，不让课程示例拖垮浏览器。

若研究循环检测，应把代码放独立进程并由外部超时终止，记录策略与标准差别。不能把一份新策略插入主实现后只重跑成功 demo，就宣布仍然兼容。A+ 注释特别反对任意深度推断循环，测试也应保留很深但有限的正例。

恶意对象还可能让 then getter 每次读出不同函数。一次读取规则保护一致性，但不消除首次 getter 的副作用。安全审查关注可执行对象来源、权限与隔离；协议审查关注结果和顺序。两种审查都需要，却不能互相冒充。

## 不把所有故障都叫恶意

真实 thenable 也可能因库 bug 重复通知或抛错。解析算法按行为处理，不需要判断意图。叫它恶意只是在强调输入不可信的最坏情况，不能因此跳过正常兼容或随意修改结果。

错误分类也要保持精确：直接自解析是 TypeError，外部 getter 的 Error 应原样透传，永久 pending 没有标准超时错误。应用层给出截止原因时，应标明来源，避免把自己超时包装成底层实现违反 A+。

## 练习与验收

为 getter 只读一次、重复通知、通知前抛错和直接自引用各写断言，再执行项目与官方测试。不要运行无限循环。验收能说明哪些拒绝是标准强制、哪些循环检测是可选，为什么任意深度限制错误，以及为何异步调度解决栈深但不解决无限资源消耗。

官方资料核验日 2026-12-04。[参考原文](https://promisesaplus.com/) · [阶段](./index.md) · [路线](../index.md)。

[上一课：A+ 2.3：递归采用与首次通知](./23-解析过程通知与异常.md) · [下一课：手写A+ Promise：状态、解析与调度](../05-实现与验收/25-手写完整实现.md)
