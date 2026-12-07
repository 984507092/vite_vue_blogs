---
title: esbuild：快速构建与转换边界
description: 实际执行bundle与transform，区分语法处理、类型检查和目标运行环境。
track: engineering
stage: 02-构建工具
order: 16
date: 2026-12-04
sources:
  - https://esbuild.github.io/api/
  - https://esbuild.github.io/content-types/
---

# esbuild：快速构建与转换边界

<MechanismDiagram id="engineering-module-graph" title="模块依赖图：解析、追踪与反向失效" />

**读图：** 沿左列从入口说明符到已解析身份，再转换和收集依赖，递归处理未见模块。右列解释图的两种使用：生产从入口取得可达模块，开发由变化模块追踪导入者。虚线是增量传播，不表示每次调用重新执行所有模块。循环分析用已访问集合终止，但程序初始化是否正确仍需语言语义验证。

## 两种接口先分清

前置是AST、模块图和输出格式。esbuild提供build处理入口与依赖图，transform则处理一段源码，不自动解析并打包它的依赖。本课程固定0.28.2，使用Node24运行。它可以处理JS/TS/JSX和一些资源类型，但TypeScript支持主要是语法擦除与转换，不等于运行完整类型检查器。

快速工具并不替代正确构建契约。target影响语法兼容转换，platform影响包解析和宿主假设，format决定输出模块形式。三个选项不能互相替代：输出ESM不保证所有浏览器API存在，降低target也不自动给缺失标准库安装polyfill。

## 同一库入口的实际构建

下载 [实验室](/learning/build-tool-lab.zip)，执行 `npm run build:esbuild`，再导入dist/esbuild/library.mjs，预期result为六。脚本使用entryPoints、bundle、platform node、format esm、target es2022和sourcemap。输出路径限定在自己的子目录，不清理其他工具结果。

下面保存为 `esbuild-transform.mjs`，运行 `node esbuild-transform.mjs`：

```js
import { transform } from 'esbuild';
const result = await transform('const count: number = "wrong"; export { count };', {
  loader: 'ts', format: 'esm', target: 'es2022', sourcemap: 'external', sourcefile: 'input.ts',
});
console.log(result.code.includes(': number'), result.code.includes('wrong'));
console.log(JSON.parse(result.map).sources[0]);
```

预期false/true与input.ts。类型注解被移除，但字符串赋给number这一静态错误没有被拒绝。项目另用tsc检查同一类反例，明确把转换成功与类型正确分成两份证据。看到工具支持TS，就省掉类型检查，是常见工程缺口。

## 构建图与外部依赖

bundle为true时，工具解析入口依赖并合入可处理模块；false或transform模式则不等同完整图构建。external让某些依赖留给运行端，输出可能变小但消费者仍须提供它们。解析条件与mainFields等影响入口选择，和Node原始加载不一定完全一致。

插件可介入resolve与load，在合适阶段提供内容；它不等于Babel那样对任意AST节点开放同一visitor模型。要做复杂语法转换，先核对接口是否适合，必要时使用独立转换器。不要为了沿用习惯把插件回调当成另一个工具的内部钩子。

## 增量环境要关闭

需要长期watch或serve时可用context，保存构建上下文并在结束dispose。一次性build有自己的生命周期，测试不能遗留开发服务导致进程不退出。取消构建与取消远程副作用也不同，插件发起的外部操作仍需单独管理。

原生二进制按平台安装，ignore-scripts是否适用要以包的安装方式与实际执行为准；本实验通过平台包运行验证。跨机器复现时使用lock重新安装，不复制不同架构产物。出现不可执行错误先核对工具链，避免误改源码语法。

## 调试与验收

define属于编译期表达式替换，字符串需要正确编码，不是把运行时process.env自动搬到浏览器。插件返回的resolve或load结果也应登记必要依赖，否则watch可能漏掉外部配置变化。工程中速度与正确性并不对立：先明确输入和完成协议，再利用缓存与并行处理，才能让快结果仍可复现。

语法不支持查loader和文件扩展名，模块缺失查resolve/external，运行找不到依赖查产物是否外置，浏览器异常查platform与目标API。Source Map也要检查实际来源和部署路径，不以一个sourcemap选项证明定位完整。

练习分别用transform和build处理含相对导入的文件，观察哪一步真的合入依赖；再用非法TS类型样本同时运行转换和检查。验收给出产物导入结果、转换输出与类型失败，解释性能、语法、检查和平台各自边界。此处不拿不同压缩选项的体积作为工具排名。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：Rspack：兼容接口与Rust构建核心](./15-Rspack.md) · [下一课：Turbopack：Next.js中的增量构建器](./17-Turbopack.md)
