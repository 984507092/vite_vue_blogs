---
title: "顶层await：模块图的异步初始化"
description: "顶层await：模块图的异步初始化的协议机制、运行例子与生命周期边界。"
track: es6
stage: 10-生成器异步与模块加载
order: 83
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/ecmascript-language-scripts-and-modules.html#sec-moduleevaluation
---

# 顶层await：模块图的异步初始化

<MechanismDiagram id="es6-module-host-evaluation" title="Module加载：宿主解析与执行屏障" />

**读图：** 说明符先由浏览器或Node解析为身份，源码加载和解析后建立导入导出链接，再执行模块体。顶层await让初始化完成成为异步屏障，依赖者在相关结果完成后使用命名空间。循环可链接却可能过早读取，动态import的Promise也等待执行结果，不只是下载文件。

**标准范围：ES2022。** Node实验使用版本24；浏览器专用片段单独标注。

## 模块可以等待，依赖者也受影响
前置是async/await独立课与动态import。顶层await让ES模块执行阶段等待异步结果，不需要包一层立即调用函数。它不是所有脚本都允许的语法，CommonJS与普通浏览器脚本不能直接照用。导入者依赖该模块的初始化完成，也会受到等待或拒绝影响。

一个模块请求配置时长期pending，可能拖住相关依赖链；两个模块通过外部结果相互等待还可能形成逻辑死等。能写顶层await不表示适合在公共库导入时做无限网络连接，应有截止、错误和启动策略。

## 完整实验
保存 top-level.mjs，执行：
```js
import assert from 'node:assert/strict'
const url = 'data:text/javascript,const value=await Promise.resolve(7);export {value}'
const result = await import(url)
assert.equal(result.value, 7)
await assert.rejects(import('data:text/javascript,await Promise.reject(new Error("init failed"));export const value=1'), /init failed/)
console.log('module initialization includes awaited completion: passed')
```
预期通过。动态import的Promise不仅等待文件到达，也等待模块成功执行；拒绝初始化不会得到一份假装成功的命名空间。

## 初始化与业务请求的分工
加载静态公开配置可有合理顶层等待，但请求用户身份、租户或每次变化的数据不应缓存成模块全局当前值。Node进程服务多个请求，模块实例通常共享；把第一次用户放进模块状态可能串数据。工厂或请求上下文更适合这些信息。

构建器target也影响支持。转换器无法总把异步模块无损变成同步require，Node24require同步ESM遇到含TLA的图仍有限制。输出目标和消费者协议必须一致，不只是修改扩展名。

## 验收

异步初始化对模块图的影响并不要求所有无关模块都停住。分析时沿实际依赖边查谁需要等待，不要把一处await画成停止整台应用。另一方面，顶层初始化可能把失败推到整个入口加载，用户看到的是服务未就绪，错误反馈与普通页面请求不同，启动日志和健康检查需要对应。

可以将昂贵工作从模块体移到显式create或start函数，使库导入保持轻量，让应用决定何时、以什么配置和截止启动。显式工厂还能为测试创建独立实例，避免模块单例状态互相污染；这是架构选择，不是顶层await语法本身有问题。
建立一个配置模块和两个依赖者，控制配置完成前后可观察输出；再注入失败并设置总截止。验收说明哪一支被阻塞、谁接收拒绝、哪些数据不应放模块单例。async与函数体await的机制请交叉阅读，不在这里复制整条Promise路线。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：import.meta：模块自身的宿主信息](./82-import-meta与资源定位.md) · [下一课：读懂规格：抽象操作与完成记录](../11-规格提案与编程实践/84-读懂规格算法.md)

