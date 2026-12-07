---
title: "Thunk：延迟调用与回调完成协议"
description: "Thunk：延迟调用与回调完成协议的协议机制、运行例子与生命周期边界。"
track: es6
stage: 10-生成器异步与模块加载
order: 73
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-promise-constructor
---

# Thunk：延迟调用与回调完成协议

<MechanismDiagram id="es6-generator-promise-runner" title="Generator runner：等待后再恢复" />

**读图：** 执行器先推进游标并检查结果，结束时采用最终return，未结束则采用yield值。成功结果进入next，拒绝原因进入throw，生成器内catch可以恢复，否则拒绝最终任务。虚线表示下一轮推进而非线程切换；步骤上限不能中断一个永远pending的底层I/O。

**标准范围：函数模式，非专属语法。** Node实验使用版本24；浏览器专用片段单独标注。

## 延迟的是启动，不是已经产生的结果
前置是闭包和Node回调。Thunk常用来把带参数调用包装成无参数或受控参数函数，等消费方需要时再启动。历史Generator异步库使用回调Thunk，把结果回送给runner；它不是语言内建类型，也不等于Promise。

函数工厂未调用前可以推迟工作，已经创建并启动的Promise则无法靠包装器倒退启动时机。设计限并发时应保存工厂，而不先启动全部再把结果装进函数。传统回调适配还要处理错误优先、同步抛错和重复通知。

## 完整有界适配
保存 thunk.mjs，执行：
```js
import assert from 'node:assert/strict'
let starts = 0
function callbackTask(value, done) { starts += 1; done(null, value * 2); done(null, 999) }
const makeThunk = value => done => callbackTask(value, done)
function toPromise(thunk) {
  return new Promise((resolve, reject) => {
    thunk((error, value) => error ? reject(error) : resolve(value))
  })
}
const thunk = makeThunk(3)
assert.equal(starts, 0)
assert.equal(await toPromise(thunk), 6)
assert.equal(starts, 1)
assert.equal(await toPromise(thunk), 6)
assert.equal(starts, 2)
console.log('factory delays each start, Promise settles once: passed')
```
预期通过。重复回调无法改变Promise最终结果，却仍说明底层任务可能继续做副作用；一次结算不等于一次工作。再次调用Thunk会重新启动，而再次then同一个Promise不会。

## 适配边界
本例只接收单一成功值，某些Node接口有多个结果、事件流或持续通知，不应全部套进单结果Promise。error优先回调约定通常以空值表示成功，任意业务失败原因需要明确规范，不能随意用真值判断覆盖零原因协议。

取消也必须由底层接口支持，并在完成后移除监听。Promise构造器会捕获执行器里的同步异常，但之后异步回调中的新throw不在该同步栈里，需通过reject传递。写适配器时逐一列出完成路径。

## 练习验收
适配一个真实fs.readFile回调接口，保持编码、错误身份和单次完成；再设计可取消定时任务，测试启动前与启动后取消。不要将本节Thunk模式称为ES标准新增API。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：Generator的throw与return：恢复和清理](./72-Generator-throw与return.md) · [下一课：Generator异步执行器：采用、恢复和错误注入](./74-Generator异步执行器.md)

