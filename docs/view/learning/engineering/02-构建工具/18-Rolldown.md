---
title: Rolldown：Rust模块构建与Rollup风格接口
description: 固定版本运行库构建，区分独立Rolldown与Vite上层应用处理。
track: engineering
stage: 02-构建工具
order: 18
date: 2026-12-04
sources:
  - https://rolldown.rs/guide/getting-started
  - https://rolldown.rs/apis/bundler-api
  - https://vite.dev/guide/
---

# Rolldown：Rust模块构建与Rollup风格接口

<MechanismDiagram id="engineering-module-graph" title="模块依赖图：解析、追踪与反向失效" />

**读图：** 沿左列从入口说明符到已解析身份，再转换和收集依赖，递归处理未见模块。右列解释图的两种使用：生产从入口取得可达模块，开发由变化模块追踪导入者。虚线是增量传播，不表示每次调用重新执行所有模块。循环分析用已访问集合终止，但程序初始化是否正确仍需语言语义验证。

## 独立构建器与上层工具

前置是Rollup模块图和Vite8。本课固定Rolldown1.4.0，实际通过独立Node API构建同一library入口。Vite8使用Rolldown并不表示“Vite就是Rolldown改名”：Vite还提供HTML入口、开发服务、HMR、环境处理与应用约定；Rolldown负责其适用范围内的模块构建与输出。

Rolldown采用Rust核心并提供与Rollup接近的接口，帮助生态迁移。兼容目标不等于每个历史插件内部假设都成立，尤其私有AST、非公开属性、钩子执行顺序和输出细节仍需按本版本测试。工具名称相似时，更应把公开契约和实际行为分开。

## 运行真实产物

下载 [实验室](/learning/build-tool-lab.zip)，执行 `npm run build:rolldown`，随后运行：

```sh
node -e "import('./dist/rolldown/library.mjs').then(m=>console.log(m.result,m.label))"
```

预期六与build-tool-lab。脚本取得bundle，write指定format es与sourcemap，最后在finally里close。下面的内存实验可单独保存为 `rolldown-once.mjs`：

```js
import { rolldown } from 'rolldown';
const bundle = await rolldown({ input: 'src/library.js' });
try {
  const result = await bundle.generate({ format: 'es' });
  console.log(result.output.some(item => item.type === 'chunk'));
} finally { await bundle.close(); }
```

在项目根目录执行预期true。生成了chunk只证明输出阶段可用，标准测试仍实际导入写盘产物并断言值。不要把内存generate和部署完成混为一谈，输出路径、消费环境和资源服务仍需后续验证。

## 为什么插件迁移需要用例

插件在resolve、load、transform等阶段贡献模块内容，工具再分析依赖和生成结果。若插件只使用公开接口并返回合法code/map，迁移面相对小；若依赖某个工具AST结构、发出特殊资源或在输出钩子写外部文件，风险更高。先用最小输入验证钩子，再运行代表性项目。

Rollup配置也包含很多策略选项，不能因为入口API形状相近就照搬所有配置。构建器默认平台、解析条件、外置策略、警告与压缩行为不同，可能让产物看似等价却在运行时分叉。库发布还要核对exports与类型声明，不能只看到文件生成。

## 速度与资源的合理比较

Rust并行处理可以改善一部分计算路径，但插件JavaScript执行、原生跨界、文件系统与依赖规模仍影响总时长。需要分别记录冷构建、热缓存、增量更新和内存峰值。教学机器按顺序运行，避免多工具同时抢CPU与内存造成不可解释数字。

比较输出时先对齐目标格式、压缩与Source Map设置，再检查真实导出与副作用。一个工具默认保留注释、另一个压缩，不足以说明优化质量。构建更快也不证明类型更正确，因为类型检查可能根本不在此阶段。

## 排查与练习

一次构建返回的bundle是持有上下文的对象，不应无限缓存它来代替规范增量接口。输出完成后关闭资源，后续如要watch应使用工具支持的生命周期。测试运行目录也要固定，避免相对入口从仓库根变成另一个文件；产物路径与源码路径分开记录，才能排除“运行了旧文件”的假成功。

原生模块加载失败先核对平台包和Node版本，入口失败看解析，插件失败看本版本支持，产物异常看format与external。出现不支持选项时先查官方，而不是静默删除它并宣称迁移完成；删除可能改变功能。把每项必要行为记录为可执行用例，是升级工具链的基础。

练习给library增加重导出和一个外部依赖，分别验证Rollup与Rolldown产物的实际消费；记录哪些配置共享、哪些需要调整。验收包含版本、关闭资源、导出结果与Source Map来源，清楚说明Vite集成验证和独立Rolldown验证是两种不同范围。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：Turbopack：Next.js中的增量构建器](./17-Turbopack.md) · [下一课：Farm：构建核心、模块资源与框架接入](./19-Farm.md)
