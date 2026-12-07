---
title: "手写Emitter：订阅、一次性与递归分发"
description: "实现订阅、退订、once 与快照分发，验证递归调用和同步错误策略。"
track: javascript
stage: 07-手写与项目
order: 67
date: 2026-12-04
sources:
  - https://nodejs.org/api/events.html
---

# 手写Emitter：订阅、一次性与递归分发

<MechanismDiagram id="javascript-emitter-reentrant-dispatch" title="Emitter：重入、一次性监听与订阅快照" />

**读图：** 事件所有者把监听关系登记到集合，emit 开始时按项目约定取得本轮快照。一次性包装器应先解除订阅再调用用户函数，否则用户函数重入 emit 会再次看到它。快照让本轮遍历不被随意增删扰乱，但删除后是否仍执行本轮已捕获监听器属于具体实现契约，应由测试固定。异常向上传播还是收集继续也要显式选择，不能由集合类型替你决定。

事件模式课讲契约，本课实现src/emitter.mjs。前置是Map、Set、函数身份与闭包；目标是让监听增删、once和错误行为可预测，而非只在成功路径打印一句。

## 数据结构

Map从事件名到Set监听器，on返回取消函数，off删除并清空空集合。emit取快照后同步调用，保证本轮监听集合稳定；发布中新增监听留到下次，移除是否影响本轮按快照契约。Set按函数身份去重，同一业务新箭头仍是不同函数。

once包装回调，必须在调用用户函数之前off，否则回调内部递归emit会再次执行自己。取消once需要保存包装器，返回解绑函数比要求外部知道内部函数更方便。

## 完整运行

在javascript-lab保存emitter-lab.mjs，执行node emitter-lab.mjs：

```js
import { Emitter } from './src/emitter.mjs';
const emitter = new Emitter();
let count = 0;
emitter.once('tick', () => { count += 1; emitter.emit('tick'); });
emitter.emit('tick');
console.log(count, emitter.listenerCount('tick'));
const values = [];
const stop = emitter.on('saved', value => values.push(value));
emitter.emit('saved', 'a');
stop();
emitter.emit('saved', 'b');
console.log(values);
```

预期一次与零监听，最后只有a。递归once测试能发现“调用后才移除”的真实bug，比简单emit一次更有价值。

## 错误策略

当前同步监听抛错会向emit调用方传播，并可能中断本轮后续监听。另一设计可逐个捕获并聚合，但不能静默吞掉；异步监听返回Promise也不会被同步emit自动等待。若需要emitAsync，单独定义顺序、并发、错误和取消。

Node原生EventEmitter还有error事件等专门语义，本工具不是完整克隆。跨进程可靠消息、持久投递和幂等不在范围，别把前端事件中心当消息队列。

## 生命周期与可观测

订阅者退出时调用stop，重复stop应安全；全局总线持有闭包会保留对象。可提供listenerCount辅助诊断，正式产品避免把敏感payload默认写日志。事件目录和参数契约有助追踪隐式依赖。

## 分发语义

快照策略意味着本轮即使取消后续监听，快照中回调可能仍执行；这与直接遍历Set不同。文档和测试保持一致，别让实现偶然决定。新增监听通常下轮生效，once先移除防递归。

同步错误传播可中断后续，若要隔离应聚合错误并明确反馈；async监听返回Promise不会被emit自动等待。另写emitAsync时定义并发、顺序和取消，不悄悄改变旧契约。

## 生命周期

取消函数保存原包装器，重复取消安全。全局总线需限制长期订阅，销毁后listenerCount不增长；消息payload敏感不默认写日志。


## 重入与错误

once先off再用户回调防递归重入，普通监听快照保证本轮集合稳定。异常同步传播可能中断后续，若要聚合另定义策略；async监听Promise也不自动被emit等待。

取消函数重复调用安全，销毁后监听数不增。事件数据不默认持久化日志，跨进程可靠通知需其他系统，不把前端总线包装成消息队列。


## 事件与业务完成

emit返回监听数量，不表示所有异步动作完成，更不表示外部写入已提交。若业务需要等待，单独emitAsync并定义并发与错误聚合；若需可靠投递，使用持久队列和幂等。小工具保持职责比不断加隐含保证更稳。

事件payload更新也有版本，生产者和消费者一起测试。不要在监听顺序里埋关键权限或事务，显式服务调用更容易审查。


## 同步发布的错误责任

当前 emit 同步调用监听，某个监听抛错会向发布者传播，并可能阻止后续监听运行。若业务希望全部运行并收集错误，就应另定接口，例如返回结果数组，而不是静默 catch 后让调用者误判成功。

异步监听返回 Promise 也不会被同步 emit 自动等待；拒绝需要监听自行处理，或由专门 emitAsync 组合。增加该能力时要定义顺序、并发上限与失败策略，不能因为函数名叫事件总线就默认具备队列、持久化、重试或跨进程通知。

## 练习与验收

测试监听中新增、取消、递归与异常，写明本轮快照策略；增加一次销毁全部监听的功能并验证。验收能解释错误和异步边界，不只证明on/emit方法存在。

核验日2026-12-04。[官方参考](https://nodejs.org/api/events.html) · [阶段](./index) · [路线](../index)。

[上一课：手写深拷贝：类型分派与共享图](./66-手写深拷贝.md) · [下一课：Fetch包装：HTTP、解析、限额与取消](./68-Fetch包装项目.md)

