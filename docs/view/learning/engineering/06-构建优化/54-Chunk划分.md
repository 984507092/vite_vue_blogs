---
title: Chunk划分：依赖共享、请求成本与缓存变化
description: 读取真实Vite manifest分析手动分块，解释初始图、动态图、重复依赖和版本失效取舍。
track: engineering
stage: 06-构建优化
order: 54
date: 2026-12-04
sources:
  - https://rollupjs.org/configuration-options/#output-manualchunks
  - https://vite.dev/guide/build.html
---

<MechanismDiagram id="engineering-chunk-loading" title="代码分割：模块边到产物映射再到装载" />

**读图：** 左列是静态入口依赖，右列从动态import边走到可延后的报告chunk。构建器归组模块并生成资源引用，浏览器按实际import与预加载策略取文件。manifest可供服务端定位入口，但不是所有运行时都直接请求manifest。箭头表示依赖或装载关系，不保证每个模块独立一文件，也不保证动态chunk一定等点击才请求。

# Chunk划分：依赖共享、请求成本与缓存变化

## 目标与前置

前置是代码分割与动态导入。目标是根据真实依赖图调整产物，而不是把“大于某大小”自动当错误。chunk是构建输出组织单位，模块是源码语义单位，一个chunk可包含多个模块，一个功能也可能需要多个chunk。分得越碎不一定越快，网络往返、解析、依赖和缓存都要一起看。

工作台将qiankun放入命名chunk，报告函数保留动态入口。宿主首屏实际导入qiankun，因此这个命名chunk依然可能属于初始加载图；改文件名不会自动让它延迟。要减少初始成本，必须改变功能依赖和加载时机，再验证用户挂载微应用时的等待，而不是只增加manualChunks配置。

## 共享与耦合

多个入口共用相同库时，抽共享chunk可减少重复并改善缓存，但它也会把更新与依赖连在一起。某个经常变化模块与稳定大库放同块，会让用户重新下载稳定内容；分得过细又增加请求和管理成本。内容哈希反映产物变化，不是业务版本号，变化可能来自构建器、插件或共享图调整。

重复依赖还可能来自版本不一致或多个运行时。把文件合并不能保证库对象身份相同，尤其框架上下文与单例依赖要核对实际版本。跨微应用独立构建有自己的共享策略，不能把宿主的manualChunks当成远端自动去重协议。

## 真实配置

[工作台](/learning/engineering-workspace.zip)的host使用Vite6.4.1与Rollup配置，显式命名qiankun块。它是可观察对照，不宣称适合全部项目。

```js
import { defineConfig } from 'vite'
export default defineConfig({ build: {
  manifest: true, sourcemap: true,
  rollupOptions: { output: { manualChunks: { qiankun: ['qiankun'] } } },
} })
```

配置要与构建器版本配套。不同版本manualChunks对依赖归属可能变化，不能从教程一个函数照抄到所有工具。手动分块也可能改变模块求值时机，带副作用代码需要回归，不能只比较文件大小。

## 完整观察脚本

冻结安装并构建后，根执行`pnpm analyze`。下面是可独立运行的精简版，列出静态与动态依赖，帮助画出加载图。

```js
import fs from 'node:fs'
const manifest = JSON.parse(fs.readFileSync('apps/host/dist/.vite/manifest.json', 'utf8'))
for (const [source, chunk] of Object.entries(manifest)) {
  console.log({ source, file: chunk.file, entry: chunk.isEntry ?? false,
    dynamic: chunk.isDynamicEntry ?? false, imports: chunk.imports ?? [],
    dynamicImports: chunk.dynamicImports ?? [] })
}
```

预期至少有宿主入口、qiankun共享块和报告动态块；具体哈希与字节随版本和源码变化，不写死为标准答案。对入口递归imports才是初始依赖集合，仅看isEntry文件大小会漏掉大部分下载成本。动态入口也可能引用初始共享块，浏览器缓存状态决定是否再次传输。

## 预算与测量

同时记录raw、压缩后字节、请求数和真实加载/交互时间。gzip估算不等于服务器实际发送，部署可能使用Brotli或没有压缩，缓存命中也可能不传正文。网络瀑布里请求开始与结束能帮助定位，CPU解析和执行还需性能面板，不能把所有时间都归网络。

优化应围绕用户路径：不使用微应用的人是否也付qiankun成本，挂载前是否可预热，远端失败是否有清楚状态。为了消除构建器chunk警告而把阈值调大，不会改变实际成本；警告是调查线索，不是自动质量分数。

练习把qiankun导入移到挂载动作的受控异步边界，比较初始图与首次挂载等待；若没有时间实测，保留设计不宣称收益。验收交付两次manifest、初始图、用户路径和功能回归，明确为什么当前手动块既有缓存价值也可能增加耦合。

[上一课](./53-动态导入与LazyLoading.md) · [下一课](./55-构建缓存.md) · [阶段目录](./index.md)
