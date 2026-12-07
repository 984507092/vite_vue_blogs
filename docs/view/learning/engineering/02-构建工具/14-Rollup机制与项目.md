---
title: Rollup：模块图、插件与库输出
description: 运行真实Rollup库构建，理解输入图与输出格式之间的接口。
track: engineering
stage: 02-构建工具
order: 14
date: 2026-12-04
sources:
  - https://rollupjs.org/introduction/
  - https://rollupjs.org/javascript-api/
  - https://rollupjs.org/plugin-development/
---

# Rollup：模块图、插件与库输出

<MechanismDiagram id="engineering-module-graph" title="模块依赖图：解析、追踪与反向失效" />

**读图：** 沿左列从入口说明符到已解析身份，再转换和收集依赖，递归处理未见模块。右列解释图的两种使用：生产从入口取得可达模块，开发由变化模块追踪导入者。虚线是增量传播，不表示每次调用重新执行所有模块。循环分析用已访问集合终止，但程序初始化是否正确仍需语言语义验证。

## 核心职责与使用场景

前置是ESM依赖图与构建阶段。Rollup从入口分析模块关系，再生成一种或多种输出，常用于库构建和对模块输出有明确要求的项目。本课程固定Rollup4.70.0，通过Node API实际写出ESM库。它不是只有“压缩功能”，也不因能输出多种格式就自动替你选择消费环境。

Rollup的插件接口围绕解析说明符、加载内容、转换模块和生成输出组织。核心偏向模块打包，处理CommonJS、TS、框架文件与CSS时通常需要对应扩展或上层工具。没有配置插件时某类资源失败是边界表现，不应拿一个不完整配置与包含全部能力的框架构建比速度。

## 实际项目与命令

下载 [实验室](/learning/build-tool-lab.zip)，执行 `npm run build:rollup`。入口为src/library.js，内部依赖math，输出dist/rollup/library.mjs与map。随后运行：

```sh
node -e "import('./dist/rollup/library.mjs').then(m=>console.log(m.result,m.label))"
```

预期六与build-tool-lab。若想独立理解API，保存下列文件为 `rollup-once.mjs` 并在项目根目录执行：

```js
import { rollup } from 'rollup';
const bundle = await rollup({ input: 'src/library.js' });
try {
  const { output } = await bundle.generate({ format: 'es', sourcemap: true });
  console.log(output[0].type, output[0].code.includes('export'));
} finally { await bundle.close(); }
```

预期chunk与true。generate只得到内存输出，write才写文件；两者都需要正确关闭bundle，以便插件释放资源。测试不能只看字符串包含export，还会实际导入标准产物检查结果，这两种证据分别证明生成接口与可执行契约。

## 输入选项与输出选项

input、external和plugins影响构建图；format、dir/file、sourcemap等影响输出。一次输入图可以生成不同格式，但不同目标的运行能力仍需单独检查。输出CommonJS后应在对应模块模式消费，输出浏览器库还要处理外部依赖、全局名与加载方式，不是随便改扩展名。

external表示不把某依赖代码合入当前产物，不代表依赖不需要存在。消费者必须能解析它；库的peer依赖策略、类型声明和package exports也要配合。把所有依赖都外置可能减小本包文件，却把运行负担转给消费者，体积报告必须说明范围。

## 插件怎样参与模块图

resolveId把说明符映射成身份，load提供内容，transform修改源码，之后还有分析与输出钩子。虚拟模块需要稳定内部ID，转换需要过滤文件并保留map。一个插件返回空表示不处理，让其他插件或默认解析继续；不能为未知id返回空模块掩盖错误。

Rollup兼容风格被不少工具采用，但API相似不代表所有内部行为一致。Vite开发按请求转换，不一定运行全部输出钩子；Rolldown追求兼容，也有版本和特性差异。写插件应靠公开契约和用例验证，不依赖私有AST属性或文件布局。

## 常见失败与验收

输入构建完成后仍可能在写盘阶段失败，例如目录不可写或输出命名冲突。这类错误不属于源码语法，却同样阻止交付。将write放在可等待的try中、close放在finally中，能够保留失败并释放插件资源；不要catch后只打印警告，否则下游会继续发布旧产物。

未解析依赖先看裸包是否需要解析插件及external策略，非JS语法失败查转换入口，多输出覆盖查file/dir与命名。动态导入可能要求目录输出或特定组合选项，不能以单文件预期限制所有程序。警告也应分类，不把任何warning都无条件忽略。

练习让library导出第二个函数，分别生成ESM与CommonJS并实际消费；再明确外置一个模块，说明运行端需要什么。验收提交pin版本、输入/输出选项、关闭资源与真实执行结果。模块优化和分块在后半课程独立展开，此处重点是建立可靠构建接口。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：HMR：模块失效、接受边界与清理](./13-HMR热模块替换.md) · [下一课：Rspack：兼容接口与Rust构建核心](./15-Rspack.md)
