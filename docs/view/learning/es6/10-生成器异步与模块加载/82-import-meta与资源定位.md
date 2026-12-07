---
title: "import.meta：模块自身的宿主信息"
description: "import.meta：模块自身的宿主信息的协议机制、运行例子与生命周期边界。"
track: es6
stage: 10-生成器异步与模块加载
order: 82
date: 2026-12-07
sources:
  - https://nodejs.org/docs/latest-v24.x/api/esm.html#importmeta
---

# import.meta：模块自身的宿主信息

<MechanismDiagram id="es6-module-host-evaluation" title="Module加载：宿主解析与执行屏障" />

**读图：** 说明符先由浏览器或Node解析为身份，源码加载和解析后建立导入导出链接，再执行模块体。顶层await让初始化完成成为异步屏障，依赖者在相关结果完成后使用命名空间。循环可链接却可能过早读取，动态import的Promise也等待执行结果，不只是下载文件。

**标准范围：ES2020 / 属性由宿主定义。** Node实验使用版本24；浏览器专用片段单独标注。

## 不把工作目录当模块目录
前置是URL解析和Node文件。import.meta是模块相关元信息对象，具体属性由宿主提供；常见url描述当前模块身份。Node24还提供相应dirname、filename和resolve等宿主能力，版本和可用协议要核对，不能把它们全部归成ES2020标准字段。

process.cwd表示进程启动的工作目录，和模块文件所在目录可不同。读取随模块交付的资源通常以import.meta.url为基准，读取用户指定工作文件则可能以cwd为准。先决定路径所有权，不要用一个相对路径应付全部场景。

## 可运行实验
保存 module-location.mjs，执行：
```js
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
const resource = new URL('./assets/data.json', import.meta.url)
assert.equal(resource.protocol, 'file:')
assert.ok(fileURLToPath(resource).endsWith('assets\\data.json') || fileURLToPath(resource).endsWith('assets/data.json'))
assert.equal(new URL('./x', 'https://example.invalid/app/main.mjs').pathname, '/app/x')
console.log('module-relative resource URL:', resource.href)
```
预期得到模块旁assets/data.json的URL，不要求文件已存在。URL构造完成不等于文件可读取或用户有权访问，读写还需实际I/O与边界检查。

## 浏览器与工具扩展
浏览器import.meta.url可能是HTTP地址，Node则常为file，data模块又有相对解析限制。不能把URL字符串直接当Windows路径拼接，fileURLToPath处理编码和平台形式。路径中空格、中文与百分号需要遵循URL转换，而非手工decode一遍再拼。

Vite等工具增加import.meta.env或hot，这些不是所有宿主天然实现的属性。发布到普通Node或浏览器时需要构建器处理或使用受控分支。环境值进入前端仍可见，元信息不提供保密。

## 练习验收

相对URL解析按目录层级与基准URL进行，字符串相加则可能漏斜杠、错误编码或把查询拼进路径。fileURLToPath专门处理file协议，不应拿HTTP资源URL硬转成本地路径；反向转换可用pathToFileURL，避免手写file前缀造成Windows盘符与空格错误。

用户上传文件名不应直接拼到模块目录下，资源定位正确不代表目录归属安全。下载包的固定资源可用模块相对URL，用户数据则放明确可写工作目录，并校验实际路径边界。将这两种目录分开，重启、部署和打包时才不会把私人数据当公开静态资产。
从不同cwd执行同一文件，比较cwd与模块相对URL；再测试含空格资源名。验收说明定位、存在性、权限和构建工具扩展四层，不在未读文件时宣称资源加载成功。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：动态import：命名空间、失败和缓存](./81-动态import与缓存.md) · [下一课：顶层await：模块图的异步初始化](./83-顶层await与初始化屏障.md)

