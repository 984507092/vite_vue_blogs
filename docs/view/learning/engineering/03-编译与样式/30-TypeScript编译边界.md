---
title: TypeScript编译边界：擦除、检查与运行
description: 用同一错误类型样本对照快速转换器与tsc，建立真实工程检查链。
track: engineering
stage: 03-编译与样式
order: 30
date: 2026-12-04
sources:
  - https://www.typescriptlang.org/docs/handbook/2/basic-types.html
  - https://esbuild.github.io/content-types/#typescript
  - https://vite.dev/guide/features.html
---

<MechanismDiagram id="engineering-ast-transform-boundaries" title="源码转换：AST、生成与独立检查" />

**读图：** 左列按解析、访问转换、生成和运行组成语法处理链，Source Map把生成位置连接回源码。右列是独立检查路径：类型检查可以拒绝语法合法但类型错误的程序，运行时解析再验证外部未知输入。横向虚线表示同一项目需要额外检查，不表示Babel、SWC或Oxc默认替你运行完整TypeScript检查器。

# TypeScript编译边界：擦除、检查与运行

## 能构建不等于类型通过

前置是Babel、SWC、Oxc与esbuild。很多前端工具快速处理TS语法，移除类型注解并转换可执行结构，却不运行完整类型检查。这能加快交互式转换，但意味着项目必须另设检查命令。TypeScript接口只在检查阶段存在，网络输入的实际结构还需运行时解析，不能把类型参数当成验证器。

下载 [实验室](/learning/build-tool-lab.zip)，固定TypeScript7.0.2作为本例当前检查器，不升级其他课程项目的TS5.9复现基线。版本差异可能影响诊断或实现路径，所有结果都绑定到自己的package与lock。依赖隔离使学习新工具不会意外改变主站。

## 一个故意非法的类型输入

fixtures/invalid.ts把字符串赋给number，语法本身合法。执行 `npm run typecheck:negative` 预期非零，这是负例成功暴露错误，不是项目需要忽略的失败。脚本名称明确标记negative，不能把它当正常项目的全绿检查入口。再保存以下为 `erase-types.mjs`，执行 `node erase-types.mjs`：

```js
import fs from 'node:fs/promises';
import { transform } from 'esbuild';
const source = await fs.readFile('fixtures/invalid.ts', 'utf8');
const output = await transform(source, { loader: 'ts', format: 'esm', target: 'es2022' });
const module = await import('data:text/javascript,' + encodeURIComponent(output.code));
console.log(module.result, typeof module.result);
```

预期not a number与string，证明擦除后的程序仍运行，类型注解没有转成运行判断。项目测试会捕获tsc退出码与诊断，再验证转换结果，避免把预期失败命令误计为检查通过。实际业务不能让这个fixture进入发布入口，它只是教学反例。

## target、lib与module分工

target控制输出语法，lib给检查器标准库声明，module与moduleResolution处理导入导出及寻找规则。声明里有某API，不代表目标运行时真的实现；语法降低也不自动注入所有polyfill。浏览器DOM和Node内建模块又属于宿主，应根据实际部署环境配置。

只转译工具常按单文件处理，某些依赖跨文件类型信息的特性需要谨慎。isolatedModules等检查可以帮助发现不适合单文件转换的写法，但配置不是万能补丁。将类型导入明确写为import type，避免运行时寻找一个只存在于类型空间的出口。

## 类型检查在流程哪里运行

开发可在编辑器与独立watch中持续检查，CI必须有可失败的确定命令；构建和检查可按资源选择串行或受控并行。本机内存有限时顺序执行更可解释，不能为速度省掉strict或把错误吞成warning。发布前确认检查读取了正确tsconfig和所有源码范围。

命令行直接传文件与项目模式可能使用不同配置，检查一个入口也不代表全部文件被纳入。排查先看有效配置和include/exclude，再看第一条诊断。旧dist存在不代表新检查通过，构建产物与检查结果要绑定同一源码状态。

## 运行时边界仍需Schema

即使静态类型全绿，HTTP、文件与localStorage在运行时可能含错误结构。使用unknown接收并逐项解析，返回经过投影的业务对象，才能建立实际证据。权限、唯一性与版本竞争又属于业务和存储层，不能全部寄托在一个类型别名。

构建常量、环境变量和JSON导入也可能有静态声明与实际内容差异。需要测试真实输入及错误路径，不只执行合法样本。转换器、检查器和运行解析器各自承担一层保证，工程完成需要把三者连接起来。

## 练习与验收

给fixture增加缺失字段、错误模块路径和不支持宿主API，分别判断在哪层失败。验收提交转换成功、tsc预期非零、实际运行类型以及修复后的检查零退出，解释每份证据证明什么。能在构建日志中区分语法转换和类型检查，才不会将快速dev当成完整质量门禁。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：CSS处理链：预处理、模块化、资源与输出](./29-CSS处理链.md) · [下一课：JSX编译边界：语法变换与运行时调用](./31-JSX编译边界.md)
