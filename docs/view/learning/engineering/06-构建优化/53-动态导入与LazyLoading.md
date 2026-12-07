---
title: 动态导入与Lazy Loading：加载时机与失败状态
description: 用报告按钮生成真实动态chunk，区分代码拆分、资源预取、模块缓存和用户可见等待。
track: engineering
stage: 06-构建优化
order: 53
date: 2026-12-04
sources:
  - https://vite.dev/guide/features.html#dynamic-import
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import
---

<MechanismDiagram id="engineering-chunk-loading" title="代码分割：模块边到产物映射再到装载" />

**读图：** 左列是静态入口依赖，右列从动态import边走到可延后的报告chunk。构建器归组模块并生成资源引用，浏览器按实际import与预加载策略取文件。manifest可供服务端定位入口，但不是所有运行时都直接请求manifest。箭头表示依赖或装载关系，不保证每个模块独立一文件，也不保证动态chunk一定等点击才请求。

# 动态导入与Lazy Loading：加载时机与失败状态

## 目标与前置

前置是import与代码分割基础。目标是让一个不必首屏执行的功能按需要加载，并理解从源码到产物再到网络的不同层。import()返回Promise，模块成功加载和求值后得到命名空间；构建器可据静态路径生成独立chunk。生成文件不等于一定等用户点击才发请求，预加载、共享依赖和宿主策略仍会影响网络时机。

工作台的报告按钮动态导入report.js，读取当前任务快照再汇总。这个功能适合延迟，因为首屏列表不依赖报告计算。若首屏必需内容也全部延迟，用户可能多一次等待，反而变差。Lazy Loading是选择何时付成本，不是让成本消失，也不保证每条网络环境更快。

## 模块缓存与业务数据

同一模块成功加载后通常复用模块实例，不会每次点击重跑所有顶层代码；报告函数仍应读取当前输入，不能把第一次任务列表永久缓存到模块级。模块缓存与结果缓存是两回事。并发点击还可能产生多个等待者，UI可以共享加载Promise，但失败后的重试政策应明确，别一直保存一个已拒绝Promise让用户永远失败。

动态路径也有边界。构建器需要能分析允许的模块集合，任意用户URL不等于受控代码分割。加载远程可执行代码涉及发布信任和权限，不能把import(userInput)作为一般数据处理。JSON资料与JS模块的风险不同，按需加载不是安全沙箱。

## 真实工作台实现

下载[工作台](/learning/engineering-workspace.zip)，host的report.js只导出summarize，main.js按钮触发动态导入。完整宿主已有错误和生命周期边界，下面是该机制的小型可运行片段；放入同一宿主副本并构建。

```js
let pendingReport
async function loadReport() {
  if (!pendingReport) {
    pendingReport = import('./report.js').catch(error => {
      pendingReport = undefined
      throw error
    })
  }
  return pendingReport
}
document.querySelector('#report').addEventListener('click', async () => {
  try {
    const { summarize } = await loadReport()
    document.querySelector('#report-result').textContent = summarize(store.snapshot())
  } catch {
    document.querySelector('#report-result').textContent = '报告加载失败，请重试'
  }
})
```

不要把这段同时叠加到原监听器，练习时替换对应部分，避免重复执行。失败缓存被清除允许重试；成功模块仍复用，汇总每次接收新快照。真实网络重试是否能恢复还取决于部署是否保留旧版本chunk，不是这几行Promise自动修复。

## 检查产物与网络

在根执行`pnpm build`、`pnpm analyze`，manifest里应有isDynamicEntry。启动后打开页面网络面板，记录首屏、点击和再次点击资源变化。产物检查能证明有拆分，真实网络观察才能证明当前部署加载时机；不要把构建输出截图当浏览器实测。

```js
import fs from 'node:fs'
const manifest = JSON.parse(fs.readFileSync('apps/host/dist/.vite/manifest.json', 'utf8'))
console.log(Object.entries(manifest).filter(([, entry]) => entry.isDynamicEntry))
```

预期列出报告动态入口及文件路径。它可能依赖共享chunk，浏览器会请求多个资源；单个chunk很小并不代表整条功能加载成本小。预取可以改善后续等待，也会占用户带宽，应根据访问概率和资源预算选择。

## 故障与练习验收

常见错误是部署删除旧chunk但用户仍持有旧HTML，点击后404；需原子发布、版本保留或受控刷新策略。另一个错误是加载成功后旧页面已经卸载，回调仍写DOM；实际组件应检查任务归属并清理监听。代码分割不替你管理UI生命周期。

练习断开动态文件请求或临时改错路径，确认用户看到失败而非静默；恢复后检查可重试。验收提交动态清单、网络首次与重复行为、失败状态和当前数据读回，区分拆分、延迟、预加载与结果缓存四项机制。

[上一课](./52b-代码分割原理.md) · [下一课](./54-Chunk划分.md) · [阶段目录](./index.md)
