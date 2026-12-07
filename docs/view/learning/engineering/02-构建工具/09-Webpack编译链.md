---
title: Webpack编译链：从入口到产物
description: 连接解析、模块构建、封装与输出，区分compiler和本轮compilation。
track: engineering
stage: 02-构建工具
order: 9
date: 2026-12-04
sources:
  - https://webpack.js.org/concepts/
  - https://webpack.js.org/api/compiler-hooks/
---

<MechanismDiagram id="engineering-webpack-lifecycle" title="Webpack：资源转换与编译生命周期" />

**读图：** 左列描述一次构建从配置到输出，compiler创建本轮compilation，模块图构建后进入资源生成与写盘。右列给出两类扩展入口：Loader针对匹配资源转换内容，Plugin在钩子阶段观察或改变本轮结果。箭头是职责连接，不表示所有模块严格串行；完成时必须检查诊断并关闭资源，不能只看旧输出存在。

# Webpack编译链：从入口到产物

<MechanismDiagram id="engineering-plugin-completion-contract" title="插件钩子：一次构建与异步完成契约" />

**读图：** 左列从长生命周期 Compiler 进入每轮 Compilation，插件要在正确生命周期登记和读取本轮资产，不能把上轮结果误当作新一轮状态。右列比较同步、callback与Promise钩子的完成方式：tapAsync必须正确调用完成回调，tapPromise必须交付会正确结算的Promise；异步任务不返回就可能让构建过早结束或永久等待。错误也要走该钩子的失败出口，不能只写日志并继续发布错误产物。

## 先建立完整路径

前置是模块图、Loader与Plugin。Webpack是模块打包器，读取入口，解析依赖并构建模块，把相关代码组织为输出资源。它不只负责压缩JS，也不自动完成类型检查、接口权限或发布部署。本课程固定Webpack5.113.0，配置使用Node24执行，避免把旧教程中的默认值当成所有版本保证。

下载 [实验室](/learning/build-tool-lab.zip)，本课先读 `scripts/build.mjs` 的webpack分支。入口library和loader形成两个可验证模块，配置指定Node目标与ESM输出。实际网页入口由Vite课演示；相同项目里的不同工具有不同目标，不据产物大小声称性能排名。

## 编译阶段各自做什么

compiler读取配置并注册插件，随后为一轮构建创建compilation。模块工厂解析入口和依赖，Loader转换资源为可处理代码，解析器收集依赖，过程递归形成图。优化阶段可以处理模块连接、分块与代码生成，资源处理阶段再由插件观察或修改assets，最后写入输出目录。

这是帮助理解的阶段模型，不应误解为所有模块都严格一项完成再做下一项；独立模块工作和钩子可交错。模块图与输出chunk图也不同：一个源模块可能出现在不同构建目标中，多个源模块可能合成一个输出文件。定位问题先明确是在解析、转换、优化、资源生成还是写盘，不把所有失败都叫“编译报错”。

## 用Node API取得真实错误

项目使用compiler.run并在回调后close。完成时除了顶层error，还要检查stats.hasErrors；有些编译诊断在stats中，不会成为第一个回调参数。下面可保存为 `webpack-once.mjs` 放在项目根目录执行：

```js
import webpack from 'webpack';
import path from 'node:path';
const compiler = webpack({ mode: 'production', target: 'node', entry: './src/library.js', output: { path: path.resolve('dist/webpack-once'), filename: 'library.cjs', library: { type: 'commonjs2' } } });
compiler.run((error, stats) => {
  compiler.close(closeError => {
    if (error || closeError || stats?.hasErrors()) {
      console.error(error || closeError || stats.toString({ all: false, errors: true }));
      process.exitCode = 1;
    } else console.log('assets:', stats.toJson({ all: false, assets: true }).assets.length);
  });
});
```

预期至少一个产物，进程正常退出。测试会实际导入标准项目产物并断言result为六，避免仅用“assets非空”证明业务可用。若漏掉close，持久缓存或插件资源可能仍占用；若忽略stats错误，自动化会把失败产物误判成功。

## mode与target的不同职责

mode选择一组开发/生产默认策略，target描述输出要运行的宿主能力。`mode: production`不等于输出能在任意旧浏览器运行，`target: node`也不会把浏览器DOM移到服务端。语法转换、polyfill与外部依赖仍需要独立配置。默认压缩和优化可能随版本变化，应记录锁文件与配置。

development便于调试，但开发成功不证明production优化后行为相同。插件依赖环境、死代码分支、资源路径和运行时模块加载都可能在生产暴露问题。因此验收不仅运行dev，还要构建并在实际目标执行产物。

## 排错和验收

watch模式还要区分“本轮失败”和“服务已终止”。开发工具可能报告错误后继续监听，等待下一次修复；CI一次性构建则必须把错误映射为非零退出。把两种入口共用日志却不区分退出协议，会让自动化误以为仍在等待就是成功。测试脚本应采用一次构建、检查诊断、关闭compiler的明确流程。

入口找不到先查context和相对路径，语法失败查Loader链，输出不可导入查library格式和package模式，缺报告查Plugin阶段。使用最小入口减少噪声，再逐项恢复配置，不要同时升级所有插件。缓存清理可以帮助复现，却不能替代声明正确输入。

练习故意把入口指向不存在文件，确认命令退出非零；恢复后导入产物并断言result。验收说明compiler/compilation、模块/chunk、mode/target三对概念的区别，并记录关闭资源和检查stats的理由。下一课在此机制上运行最小配置。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：模块解析与package exports](../01-模块与编译原理/08-模块解析与package-exports.md) · [下一课：Webpack最小项目：入口、规则与输出契约](./10-Webpack最小项目.md)
