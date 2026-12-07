---
title: "动态import：命名空间、失败和缓存"
description: "动态import：命名空间、失败和缓存的协议机制、运行例子与生命周期边界。"
track: es6
stage: 10-生成器异步与模块加载
order: 81
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-import-calls
---

# 动态import：命名空间、失败和缓存

<MechanismDiagram id="es6-module-host-evaluation" title="Module加载：宿主解析与执行屏障" />

**读图：** 说明符先由浏览器或Node解析为身份，源码加载和解析后建立导入导出链接，再执行模块体。顶层await让初始化完成成为异步屏障，依赖者在相关结果完成后使用命名空间。循环可链接却可能过早读取，动态import的Promise也等待执行结果，不只是下载文件。

**标准范围：动态import ES2020。** Node实验使用版本24；浏览器专用片段单独标注。

## 运行时加载仍有模块语义
前置是静态import。import(expression)返回Promise，完成后取得模块命名空间，默认导出通过default访问。它可以按业务条件启动加载，但不自动创建线程，也不表示同一模块每次都重新执行。宿主按解析身份缓存，同一身份通常重用实例。

说明符求值、解析、读取、链接和执行都可能失败，调用者应拥有拒绝处理。路径来自用户输入时，不要允许任意服务器文件或外部代码加载；使用有限映射，把业务选项映射到受控模块。

## 完整实验
保存 dynamic.mjs，执行：
```js
import assert from 'node:assert/strict'
const url = 'data:text/javascript,export let value=1;export function next(){value++}'
const first = await import(url)
first.next()
const second = await import(url)
assert.equal(first, second)
assert.equal(second.value, 2)
await assert.rejects(import('data:text/javascript,throw new Error("load failed")'), /load failed/)
console.log('dynamic loading reuses module identity: passed')
```
预期通过。错误可能来自模块执行而非网络，“加载失败”日志应保留阶段与有限上下文，不把所有错误重试成无限循环。

##  bundler与宿主
浏览器使用URL和跨域规则，Node支持自己的文件及包解析，打包器可以把有限动态导入转换成资源chunk。任意字符串拼路径可能超出静态分析，构建器需要上下文限制或显式映射。构建成功不保证所有运行时拼出的路径都存在。

添加随机查询参数可形成新身份，但会保留更多实例、打破单例并增加内存，不应当作通用reload。插件热更新与缓存失效有自己的协议。对于一次性功能模块，缓存Promise还要决定失败后是否允许新尝试。

## 验收

加载函数应决定失败后如何重试。如果缓存的是一次被拒绝的import Promise，再次返回同一Promise只会再次观察旧失败，不是新的网络尝试；但对同一模块身份的执行失败，宿主也可能保留相应错误记录。需要恢复的系统应查具体宿主与版本，不通过随机URL逃避设计。

使用有限模块表时，表里的每个值可以是返回import的工厂，只有选中项才启动。先对所有工厂执行再选结果，会失去懒加载收益。调用者应等待真实模块导出，不用setTimeout猜什么时候加载完；某个模块加载成功不代表其内部后台工作都已完成，模块自己仍须定义初始化接口。
建立两个允许模块的映射，只接受已知功能键，测试重复加载、未知键和模块执行抛错。说明最终返回的是命名空间而不是默认值，解释为什么动态导入既不是eval，也不是自动并行CPU。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：模块循环：链接成功与初始化失败](./80-循环依赖与初始化.md) · [下一课：import.meta：模块自身的宿主信息](./82-import-meta与资源定位.md)

