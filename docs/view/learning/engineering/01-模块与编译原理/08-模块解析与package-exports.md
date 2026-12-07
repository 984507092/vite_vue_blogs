---
title: 模块解析与package exports
description: 区分说明符、解析条件、公开入口和真实文件身份，定位跨环境模块故障。
track: engineering
stage: 01-模块与编译原理
order: 8
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/packages.html
  - https://webpack.js.org/configuration/resolve/
  - https://vite.dev/config/shared-options.html
---

<MechanismDiagram id="engineering-module-graph" title="模块依赖图：解析、追踪与反向失效" />

**读图：** 沿左列从入口说明符到已解析身份，再转换和收集依赖，递归处理未见模块。右列解释图的两种使用：生产从入口取得可达模块，开发由变化模块追踪导入者。虚线是增量传播，不表示每次调用重新执行所有模块。循环分析用已访问集合终止，但程序初始化是否正确仍需语言语义验证。

# 模块解析与package exports

## 解析不是简单拼接路径

前置是ESM、CommonJS与模块图。解析器把源码说明符转换成模块身份：相对路径以导入者为起点，裸包名还要查包安装位置、公开入口和匹配条件。构建器可增加alias或虚拟模块，Node则有自己的包规则。编辑器能跳到某文件，不代表浏览器或服务端执行时会解析到同一文件。

下载 [实验室](/learning/build-tool-lab.zip)，检查各工具package.json可以看到type、main、module或exports等字段。不同历史工具支持的入口策略有差异，不应只读其中一个字段就断定所有环境都选它。尤其ESM/CJS双入口和browser/node条件，会让同一个包名在不同目标中加载不同实现。

## exports定义公开边界

包的exports可以声明根入口、子路径及条件映射。它使作者明确哪些内部文件可被消费者依赖，未导出的深层路径即使物理存在，也可能被拒绝。不要为修复这种错误直接改node_modules或绕到内部绝对路径，那会把当前版本文件布局当成公共契约。

条件通常与import/require、node/browser及工具自定义条件有关，匹配策略和优先级需要按目标文档核对。default作为兜底可改善兼容，但必须由包作者合理组织。构建配置中的conditionNames和别名可能改变最终文件，因此排查先记录实际解析结果，而不是只看导入文本。

## 可运行的宿主解析实验

在项目根目录保存 `resolve.mjs`，执行 `node resolve.mjs`：

```js
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
console.log(import.meta.resolve('./src/math.js').endsWith('/src/math.js'));
console.log(require.resolve('webpack').includes('webpack'));
try { require.resolve('vite/internal-not-public'); }
catch (error) { console.log(error.code); }
```

前两项为true，最后是公开入口限制或目标不存在的明确错误码。这个实验验证Node的解析，不声称它与Vite浏览器图完全相同；Vite插件可以拦截virtual说明符，浏览器本身又不认识裸npm包名。需要诊断构建器时，应在其resolve钩子或日志中观察。

## 去重为什么必须基于身份

两份同名依赖可能处于不同安装位置；链接包还涉及真实路径和软链接策略。框架实例、单例缓存、Symbol协议与上下文对象可能因重复加载而分裂。即使版本号一样，两个模块身份也可能有两份状态，运行时对象比较会暴露这种区别。

alias可以统一入口，但随意把所有版本强指向一份也可能破坏依赖契约。需要先确认各消费者可兼容，再用工具提供的去重或解析控制。别名应在构建、测试、类型检查和运行环境中保持一致；只在tsconfig写paths通常不会让Node自动理解该别名。

## 类型入口和运行入口要分别验收

类型声明帮助检查器理解API，JavaScript入口供宿主执行。一个包的types可以解析成功，而对应运行文件缺失；反过来运行成功也不代表类型声明准确。条件类型入口与运行入口如果对应不同功能，会让开发者在编辑器里得到不真实承诺。发布包要在干净消费项目同时检查类型与导入。

错误出现时记录导入者、原始说明符、目标环境、解析条件、包版本及最终路径。`MODULE_NOT_FOUND`、`ERR_PACKAGE_PATH_NOT_EXPORTED`、模式不匹配和未初始化错误需要不同修复。不要以删除锁文件作为默认操作，它会改变整个依赖树却不解释根因。

## 练习与验收

建立一个本地包，用exports分别公开根入口和一个子路径，验证允许入口成功、内部路径失败。再为import与require提供不同入口，解释它们是否共享状态。验收提交包清单、两个消费命令、实际解析路径与失败码，清楚说明解析规则由谁定义。之后进入构建器，才能知道配置改变了哪一层行为。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：Plugin机制：构建生命周期与产物扩展](./07-Plugin机制.md) · [下一课：Webpack编译链：从入口到产物](../02-构建工具/09-Webpack编译链.md)
