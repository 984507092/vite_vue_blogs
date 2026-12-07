---
title: SWC：解析转换与原生编译边界
description: 固定SWC版本执行TypeScript和JSX转换，区分配置、类型检查与插件系统。
track: engineering
stage: 03-编译与样式
order: 25
date: 2026-12-04
sources:
  - https://swc.rs/docs/usage/core
  - https://swc.rs/docs/configuration/compilation
---

# SWC：解析转换与原生编译边界

<MechanismDiagram id="engineering-ast-transform-boundaries" title="源码转换：AST、生成与独立检查" />

**读图：** 左列按解析、访问转换、生成和运行组成语法处理链，Source Map把生成位置连接回源码。右列是独立检查路径：类型检查可以拒绝语法合法但类型错误的程序，运行时解析再验证外部未知输入。横向虚线表示同一项目需要额外检查，不表示Babel、SWC或Oxc默认替你运行完整TypeScript检查器。

## SWC不只是Babel的另一个名字

前置是AST与编译链。SWC提供Rust实现的解析、转换、生成等能力，在许多框架中承担JavaScript与TypeScript语法处理。本课固定官方 `@swc/wasm 1.16.22` 在Node中实际运行，不假定Babel插件能原样加载，也不把某个框架使用SWC等同于应用全部构建都由SWC完成。

解析器需要知道输入是ECMAScript还是TypeScript，是否含JSX或TSX；转换阶段再根据target和模块配置输出。支持解析某语法只表示能理解其结构，是否降低语法、生成哪些辅助代码和选择何种JSX runtime仍由配置决定。类型检查器是另一层。

## 完整转换实验

下载 [实验室](/learning/build-tool-lab.zip)，在根目录保存 `swc-demo.mjs`，执行 `node swc-demo.mjs`：

```js
import { transformSync } from '@swc/wasm';
const result = transformSync('export const count: number = 3;', {
  filename: 'input.ts',
  jsc: { parser: { syntax: 'typescript' }, target: 'es2022' },
  module: { type: 'es6' }, sourceMaps: true,
});
console.log(result.code.includes(': number'), result.code.includes('export'));
console.log(JSON.parse(result.map).sources.length > 0);
```

预期false、true、true，表示类型注解被移除，ES模块导出保留，并有来源映射。项目测试还会导入生成代码检查值，避免仅看字符串猜可执行性。将count赋成字符串，SWC仍可能完成转换，因为它不提供完整TypeScript类型检查；该反例在编译边界课继续验证。

## 目标与模块分开设置

jsc.target控制输出语法目标，module控制ESM/CommonJS等模块处理。输出语法能被某引擎解析，不表示标准库和宿主API全部存在。浏览器DOM、Node内建模块和运行时helper都有独立条件。框架提供的配置还可能覆盖默认选项，因此独立SWC实验与框架构建要分别理解。

JSX转换需要选择classic或automatic等策略，输出调用将依赖相应runtime。没有安装React并不妨碍查看生成代码，但实际执行需要提供真实运行时。测试可以只验证转换范围，并明确不宣称DOM渲染；不能把编译成功当成页面交互通过。

## 插件与兼容性

SWC的插件模型和Babel visitor不是同一个API，某些插件涉及Wasm与版本兼容。升级core时要检查插件支持，而不是认为只要都处理AST就能混用节点。框架可能限制自定义插件或提供不同入口，迁移要从实际构建集成点审查。

原生绑定按平台分发，安装缺可选包会在加载阶段失败，和输入语法错误不同。先核对Node、CPU架构和包完整性，再查转换选项。跨平台CI用锁文件重新安装，避免拷贝本机node_modules。性能比较也需保持相同转换、Source Map与类型检查范围。

本机最初尝试同版 `@swc/core`，其压缩原生载体需要把校验后的动态库写入安全缓存；Windows祖先目录的现有ACL未满足其校验，因此报 `ERR_SWC_NATIVE_CACHE`。官方临时模式也执行同样检查。本实验没有修改系统权限或跳过校验，而是显式使用官方Wasm包完成相同小型转换。成功证据属于Wasm路径，不能据此宣称本机原生绑定已可用，也不把它与原生性能混比。

## 调试和验收

转换器的配置来源也会影响可重复性：框架可能自动读取项目配置，独立API若没有加载同样选项就不应期待输出完全一致。先固定filename、parser、target和module，再引入配置发现，逐项比较变化。对于装饰器、类字段等语义敏感特性，还要测试实际运行结果，不能仅看新语法已经消失就判定转换等价。

语法错查parser与扩展名，输出模块错查module，旧环境失败查target和运行库，堆栈错位查map链。异步API要await结果并处理拒绝，不能在尚未完成时读取code。同步API也不会把CPU工作放后台，选择接口时考虑调用场景与资源。

练习分别转换TS和TSX，写清每个parser开关，再对生成模块做实际值断言；给一段类型错误源码同时跑SWC与tsc，比较结论。验收提交pin版本、输入选项、输出、map与错误边界。能说明它负责哪一段编译，才不会用快转换掩盖缺失检查。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：Babel插件：精确匹配与语义边界](./24-Babel插件.md) · [下一课：Oxc：解析、语义工具与转换](./26-Oxc.md)
