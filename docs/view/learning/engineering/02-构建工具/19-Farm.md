---
title: Farm：构建核心、模块资源与框架接入
description: 依据Farm2固定版本理解编译配置与资源输出，明确原生插件和兼容范围。
track: engineering
stage: 02-构建工具
order: 19
date: 2026-12-04
sources:
  - https://www.farmfe.org/docs/quick-start
  - https://www.farmfe.org/docs/config/compilation-options
---

# Farm：构建核心、模块资源与框架接入

<MechanismDiagram id="engineering-module-graph" title="模块依赖图：解析、追踪与反向失效" />

**读图：** 沿左列从入口说明符到已解析身份，再转换和收集依赖，递归处理未见模块。右列解释图的两种使用：生产从入口取得可达模块，开发由变化模块追踪导入者。虚线是增量传播，不表示每次调用重新执行所有模块。循环分析用已访问集合终止，但程序初始化是否正确仍需语言语义验证。

## 先看它提供的层次

前置是模块构建、开发服务与Plugin。Farm提供Rust编译核心及JavaScript配置入口，并围绕模块、资源与开发体验建立工具链。本课程固定@farmfe/core2.0.1，使用独立库入口验证构建，不把框架脚手架能力和核心API混为一体。选择工具先看当前版本和项目目标，而不是只记实现语言。

Farm处理入口、依赖解析、转换与输出，也有自己的插件与运行时机制。对浏览器应用，资源图和动态加载需要相应运行时配合；对库输出，则应保证公开导出能被消费者使用。把targetEnv设为node或library会改变输出假设，不能只改文件扩展名期待得到同一种程序。

## 项目与实际命令

下载 [实验室](/learning/build-tool-lab.zip)，在根目录执行 `npm run build:farm`。配置位于scripts/build.mjs的farm分支，input使用src/library.js，output指向dist/farm。标准验证会读取实际生成文件，再检查其导出或可执行结果；若当前平台或配置失败，报告应保留失败，不能拿其他构建器结果替代。

以下是配置数据的可运行检查，可保存为 `farm-config.mjs` 并执行 `node farm-config.mjs`：

```js
import path from 'node:path';
const config = {
  compilation: {
    input: { library: path.resolve('src/library.js') },
    output: { path: path.resolve('dist/farm'), targetEnv: 'library', format: 'esm' },
    mode: 'production',
  },
};
console.log(Object.keys(config.compilation.input), config.compilation.output.targetEnv);
```

预期library与library目标。这个小实验只验证你组织的配置对象，真实编译仍以build:farm为准，二者不能混报。课程交付会记录锁定API的实际运行状态，帮助读者区分理解配置与成功输出产物。

## 增量与资源处理

开发模式依赖文件变化监控、模块失效和客户端更新，生产模式则需要按输出策略组织可部署资源。模块转换不是最后一步，动态资源路径、CSS、公共资源与运行时注入都可能影响页面。若只测试纯库，不应扩大为完整SPA兼容证明。

缓存同样需要全部输入。配置、插件、依赖版本、环境值与额外文件变化都可能使旧结果失效。原生核心并不自动理解JavaScript插件偷偷读取的所有外部状态，插件作者仍应遵守依赖声明和生命周期要求。构建重复执行的稳定结果比一个孤立速度数字更重要。

## 插件与生态边界

Farm有自己的原生和JavaScript扩展方式，兼容某些其他生态接口也要按官方支持表核对。Webpack Loader、Rollup插件和Farm原生插件并非同一ABI或生命周期；不能因为都处理代码就任意替换。迁移时列出模块转换、产物处理、服务与框架功能，逐项确定接入方式。

原生可选包由平台和架构决定，Windows安装目录不能直接复制给Linux。首次安装可能下载较大的二进制，安装慢不等于运行时慢。若绑定加载错误，先核对Node、CPU、包版本与完整lock，再决定是否需要官方支持或替代方案，不通过关掉错误继续交付。

## 排查、选择与验收

配置错误看目标版本类型定义，编译错误定位具体模块，产物导出不符看targetEnv与format，浏览器运行失败看运行时资源和路径。对未知字段的删除要说明行为影响；能构建一份文件不意味着保留原项目所有功能。

练习把库目标与浏览器目标的需求列成对照，说明哪些需要HTML、CSS和加载运行时，再根据官方示例扩展。验收记录真实build:farm结果、产物消费、平台版本与尚未覆盖功能。不要将配置对象打印成功称为编译成功，也不根据未对齐的示例给构建器排绝对名次。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：Rolldown：Rust模块构建与Rollup风格接口](./18-Rolldown.md) · [下一课：开发服务器与中间件：请求如何进入模块服务](./20-开发服务器与中间件.md)
