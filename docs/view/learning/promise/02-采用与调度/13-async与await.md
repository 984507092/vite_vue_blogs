---
title: "async函数：返回契约与错误出口"
description: "独立学习async函数的同步前缀、Promise返回值、身份、采用与错误所有权。"
track: promise
stage: 02-采用与调度
order: 13
date: 2026-12-04
sources:
  - https://262.ecma-international.org/8.0/#sec-async-function-definitions
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function
---

# async函数：返回契约与错误出口

<MechanismDiagram id="async-await-suspend-resume" title="async与await：返回接口、暂停与恢复" />

**读图：** 调用 async 建立新的原生 Promise，并立即运行到等待点之前的代码。await 先求表达式再采用输入，暂停当前执行并让调用者继续；成功后恢复为表达式值，拒绝后在等待点抛出并进入相应 catch 或向外传播。后续代码与清理决定外层结果，虚线表达结果归属，不表示回到函数开头重跑。

函数加上 `async` 后，调用者究竟拿到什么？前置是链值、错误传播、`Promise.resolve` 与微任务。本课先独立学习 async 函数的接口，下一课再学习 [await 运算符](./13-await运算符.md)。两者属于 **ES2017**，Promise 属于 ES2015；A+ 不规定这套语法，也不要求手写类改变引擎的 async 行为。

## async返回的是Promise

async 函数无论是否写 await，调用都会返回新的原生 Promise。普通 `return value` 决定其成功值；`return promise` 或返回 thenable，会采用最终结果；函数体内 `throw` 决定其拒绝原因。没有显式 return 时，最终成功值为 `undefined`。它提供统一的可等待完成接口，并不要求你在函数体里使用等待。

调用仍会立即执行函数体中第一个等待点之前的代码。没有 await 的函数，其函数体可在调用返回前全部执行，但用户 then 处理器仍异步观察结果。同步循环、JSON 解析和昂贵计算不会因 async 自动转到后台。区分“函数体正在执行”和“结果通过 Promise 观察”，能解释为什么日志先出现，调用者却还没有拿到最终值。

## 实验：同步前缀、采用与对象身份

保存为 `async-contract.mjs`，运行 `node async-contract.mjs`。不需要安装依赖；例子里函数体没有 await，先观察 async 自己带来的变化。

```js
const events = [];
const source = Promise.resolve(7);
async function read() {
  events.push('body');
  return source;
}
const task = read();
events.push('caller');
console.log(events.join(' -> '));
console.log(task instanceof Promise, task === source);
task.then(value => console.log('result:', value));
async function missingReturn() { 42; }
missingReturn().then(value => console.log('implicit:', value));
```

先输出 `body -> caller` 与 `true false`，随后两个反应分别显示结果七与 `undefined`；本例的隐式返回反应可先于经过采用的结果反应，学习重点是同步前缀和最终值，不把采用层数硬背成全平台任务排序。`task` 采用 source 的值，却不是 source 本身；这不同于常规同构原生 Promise 传给 `Promise.resolve` 时可能保留身份。缓存和去重如果按 Promise 引用比较，重构成 async 包装器后需要重新检查。

## 函数体错误与调用前错误不同

保存为 `async-errors.mjs`，运行 `node async-errors.mjs`：

```js
const reason = new Error('读取失败');
async function load() { throw reason; }
let task;
try {
  task = load();
  console.log('caller received promise');
} catch {
  console.log('not reached');
}
task.catch(error => console.log('same reason:', error === reason));
async function echo(value) { return value; }
try { echo(JSON.parse('{')); }
catch (error) { console.log('argument:', error.name); }
```

先显示调用者已经取得 Promise，再显示参数解析的 `SyntaxError`，异步拒绝处理器随后确认同一错误身份。`load` 内部抛错变成返回 Promise 的拒绝，所以只在调用表达式外包同步 try/catch 捕获不到；参数表达式却在进入 `echo` 前执行，参数解析失败时函数还没机会提供 Promise。把解析移入 async 函数体，才能纳入该函数承诺的拒绝出口。

## async回调会改变原来的返回协议

`filter` 的回调要求立即返回真假判断；改成 async 后，每次立即返回 Promise 对象，这个对象为真，不代表其中最终布尔值为真。`forEach` 也不会收集并等待异步回调。即使最终内部工作成功，外层函数可能早已结束；如果失败，外层 catch 还可能完全看不到独立拒绝。

```js
const values = [1, 2, 3];
const wrong = values.filter(async value => value > 1);
console.log(wrong);
Promise.all(values.map(async value => ({ value, keep: value > 1 })))
  .then(records => records.filter(record => record.keep).map(record => record.value))
  .then(result => console.log(result));
```

保存为 `async-predicate.mjs` 后执行，先得到错误的全部三个值，再得到二和三。修正方案显式建立异步结果数组，组合完成后再做同步筛选。示例项数很小，`all` 适合；大量任务要改用 [受限并发](../03-组合与控制/19-受限并发.md)，因为 map 调用函数时工作已经启动，all 不控制启动数量。

## 接收者与后台分支仍由代码负责

普通 async 方法保留普通方法的动态 `this` 规则，提取后调用仍可能丢失接收者；async 箭头保留箭头的词法 `this`。关键字不会把类方法自动绑定到实例，也不会让调用自动具有取消或事务能力。任务生命周期要由返回值、组合器与信号表达。

刻意启动后台任务时，要明确错误所有者和结束策略；`void task()` 只是忽略表达式结果，不会处理拒绝。需要本层保证完成的步骤必须连到本层返回 Promise。改造旧链时逐条核对：成功值、拒绝身份、清理完成时点、共享状态和 Promise 身份，而不是只检查最终成功日志相同。

## 从返回契约继续学习暂停机制

async 定义“这个函数如何交付异步结果”，await 定义“本次执行如何等待一个结果后继续”。它们相关但不能合成一个模糊知识点。下一课将用受控任务解释等待普通值、拒绝转成抛出、串行与并发启动、`return await` 的错误边界，以及异步清理的完成归属。

本页的 Node 执行器和 Promise 观察属于运行实验；ES2017 原文规定 async 函数语义，不依赖本项目 CoursePromise。引擎不会因为导入手写类就把 async 返回值换成它。通过 A+ 与掌握原生 async 是不同验证范围，课程与测试都保持分开。

## 练习与验收

把 `read` 改为返回普通值、thenable、拒绝结果和不写 return，分别预测调用者立即拿到的对象及最终值。将 `JSON.parse` 从参数移到 `echo` 内部，说明错误出口如何变化。再修复一个 async filter，断言实际筛选值。验收需要解释同步前缀、每次调用的新 Promise、结果采用和调用前错误四个边界，并能指出每个后台分支由谁处理拒绝。

## 原理图怎样对应本课

可以从“调用表达式”画出两条入口：参数求值失败，直接沿同步异常出口返回；参数求值成功，进入 async 调用并建立返回 Promise。函数体开始执行后，普通 return 进入成功分支，throw 进入拒绝分支，返回 Promise 或 thenable 则进入采用分支。采用期间返回 Promise 可以仍为 pending，最终成功或拒绝后才安排相应反应。

图中“执行函数体”与“观察 Promise”必须是不同节点：前者可以同步产生副作用，后者的用户处理器不会同步插入调用栈。不要从 async 入口直接画一条“后台线程”箭头。若遇到 await，再连接下一课的暂停恢复流程；无 await 的路径也必须完整结束，说明 async 的返回契约并不依赖等待语法是否出现。

官方资料核验日 2026-12-04。[ES2017 async 函数规范](https://262.ecma-international.org/8.0/#sec-async-function-definitions) · [阶段](./index.md) · [路线](../index.md)。

[上一课：微任务：Promise反应何时继续](./12-微任务检查点.md) · [下一课：await运算符：暂停范围与依赖顺序](./13-await运算符.md)
