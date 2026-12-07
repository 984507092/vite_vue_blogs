---
title: Oxc：解析、语义工具与转换
description: 运行Oxc解析器和转换器，理解诊断返回、输入语言与AST生态边界。
track: engineering
stage: 03-编译与样式
order: 26
date: 2026-12-04
sources:
  - https://oxc.rs/docs/guide/usage/parser.html
  - https://oxc.rs/docs/guide/usage/transformer.html
---

# Oxc：解析、语义工具与转换

<MechanismDiagram id="engineering-ast-transform-boundaries" title="源码转换：AST、生成与独立检查" />

**读图：** 左列按解析、访问转换、生成和运行组成语法处理链，Source Map把生成位置连接回源码。右列是独立检查路径：类型检查可以拒绝语法合法但类型错误的程序，运行时解析再验证外部未知输入。横向虚线表示同一项目需要额外检查，不表示Babel、SWC或Oxc默认替你运行完整TypeScript检查器。

## 工具集合而非单一打包命令

前置是AST、Babel与SWC。Oxc提供围绕JavaScript/TypeScript的解析、语义分析、转换及相关工具组件。本课固定oxc-parser和oxc-transform0.161.0，使用Node接口实际处理源码。它们可被更高层工具集成，但独立解析器不会自动构建HTML、启动HMR或完成整个应用打包。

理解Oxc时先看具体包负责什么：parser返回语法树、模块信息和诊断；transformer根据输入语言和目标转换代码。一个工具族的名字不表示每个包都包含全部能力。也不能因为解析支持TS，就认定它是完整的TypeScript检查器。

## 完整解析与转换实验

下载 [实验室](/learning/build-tool-lab.zip)，在根目录保存 `oxc-demo.mjs`，执行 `node oxc-demo.mjs`：

```js
import { parseSync } from 'oxc-parser';
import { transformSync } from 'oxc-transform';
const source = 'export const total: number = 3;';
const parsed = parseSync('input.ts', source);
if (parsed.errors.length) throw new Error(parsed.errors[0].message);
console.log(parsed.program.type, parsed.module.hasModuleSyntax);
const result = transformSync('input.ts', source, { lang: 'ts', target: 'es2022', sourcemap: true });
if (result.errors.length) throw new Error(result.errors[0].message);
console.log(result.code.includes(': number'), result.map.sources.length > 0);
```

预期Program/true与false/true。文件名与lang共同表达输入，sourceType可进一步明确模块模式。诊断可能通过errors返回，调用返回了对象不等于完全没有错误，因此测试必须检查诊断后再消费code。不要只打印一棵树就认定输入合法。

## AST与语义信息的区别

语法树描述结构，绑定与引用关系还需要相应分析。相同标识符文本可以属于不同作用域，安全重命名和未使用检测不能只凭名字比较。Oxc生态提供相关能力，但使用哪个接口与哪种数据格式应按版本文档核对，不能把Babel NodePath方法直接调用到Oxc节点上。

不同工具的AST接近某些约定，也可能在节点、位置、注释和TS扩展上不同。混合流水线需要适配，传递源码和Source Map往往比直接共享未约定树结构更稳定。性能收益不能以丢掉诊断和映射为代价。

## 转换目标与运行时

target决定部分语法降低，typescript选项控制类型擦除相关行为，jsx选项影响runtime调用。输出可能引入helper，需要根据目标和配置管理依赖。转换一个含错误类型的赋值仍可能成功，说明语法转换没有证明静态类型正确；真实项目应保留独立检查命令。

define等替换功能也不是运行时环境读取，写入浏览器产物的值可被查看。不要把服务端密钥交给编译器替换后希望它隐藏。对公开常量，使用明确JSON编码和有限允许列表，构建参数变化也应参与缓存输入。

## 失败路径与验收

某些解析器支持错误恢复，发现诊断后仍返回部分AST或代码，这是给编辑器等场景保留信息，并不允许发布构建继续忽略错误。应用层必须检查errors，并按严重程度决定失败。测试要刻意输入语法坏样本，确认调用者不会因为拿到非空对象就把它当合法产物；这个边界比只测正常输入更能验证集成正确。

原生绑定加载失败先看平台包，解析诊断看输入语言与sourceType，生成代码运行错看target、helper和消费环境。API更新可能改变选项名或诊断结构，锁定版本后再抄当前文档，不能混合旧pin与新接口。实际包的类型声明可以补充确认字段，但仍要执行验证。

练习对一段合法TS、语法错误TS和类型错误TS分别运行parser、transformer与tsc，说明每层能拒绝什么。验收提交诊断数组、生成代码、map来源和实际导出值。Oxc是编译工具链中的具体组件，掌握输入输出边界比只记“Rust更快”更有迁移价值。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：SWC：解析转换与原生编译边界](./25-SWC.md) · [下一课：PostCSS：CSS语法树与插件流水线](./27-PostCSS.md)
