---
title: JSX编译边界：语法变换与运行时调用
description: 运行TSX转换并检查产物，区分类型、JSX runtime与真正的界面渲染。
track: engineering
stage: 03-编译与样式
order: 31
date: 2026-12-04
sources:
  - https://babeljs.io/docs/babel-plugin-transform-react-jsx
  - https://swc.rs/docs/configuration/compilation
  - https://esbuild.github.io/api/#jsx
---

# JSX编译边界：语法变换与运行时调用

<MechanismDiagram id="engineering-ast-transform-boundaries" title="源码转换：AST、生成与独立检查" />

**读图：** 左列按解析、访问转换、生成和运行组成语法处理链，Source Map把生成位置连接回源码。右列是独立检查路径：类型检查可以拒绝语法合法但类型错误的程序，运行时解析再验证外部未知输入。横向虚线表示同一项目需要额外检查，不表示Babel、SWC或Oxc默认替你运行完整TypeScript检查器。

## 尖括号不是浏览器原生执行语法

前置是AST和TypeScript转换。JSX把界面描述写成语法结构，编译器再生成函数调用或相应runtime入口。浏览器直接执行普通JS通常不认识未转换JSX，因此需要构建处理。JSX不是HTML字符串拼接，也不自动创建DOM；生成调用由所选运行时解释，React与其他库可以有不同约定。

TSX还同时包含类型语法，需要先按正确语言模式解析，再擦除类型和处理JSX。`.ts` 与 `.tsx` 不是随意命名风格，它们会影响尖括号的解释。用错误loader解析报错时，先看输入模式，不要把合法JSX改成字符串绕过。

## 完整转换实验

下载 [实验室](/learning/build-tool-lab.zip)，fixtures/component.tsx定义Heading。保存以下为 `jsx-transform.mjs` 并在根目录执行：

```js
import fs from 'node:fs/promises';
import { transform } from 'esbuild';
const source = await fs.readFile('fixtures/component.tsx', 'utf8');
const output = await transform(source, {
  loader: 'tsx', format: 'esm', target: 'es2022', jsx: 'transform', jsxFactory: 'createElement',
});
console.log(output.code.includes('createElement'));
console.log(output.code.includes('type Props'), output.code.includes('<h1'));
```

预期true以及false/false，表明类型与JSX表面语法都已转换。此例选受控classic调用名，项目测试提供小型createElement函数收集调用结果，验证标签与props传入；这个函数只用于理解协议，不冒充React渲染器，也不证明DOM交互完成。

## classic与automatic的不同依赖

classic通常生成工厂调用，工厂名与fragment规则可配置；automatic会根据约定导入jsx-runtime之类入口。两种形式最终都需要对应运行时，编译器不会凭空提供组件生命周期、状态或协调算法。库没安装或入口外置后无法解析，转换成功仍会运行失败。

开发与生产还可能使用不同辅助信息或调用入口，影响调试和输出。配置jsxImportSource时，要确认所选库真正实现对应协议，而不是只改字符串。框架插件可能同时处理Fast Refresh和其他约定，独立JSX转换不能替代其全部功能。

## JSX表达式仍执行JavaScript

花括号内表达式会求值，函数调用、副作用与异常仍按JS语义执行。把用户输入作为文本子节点与把它送进原始HTML接口是不同安全边界，JSX语法本身不是所有输出上下文的万能转义器。组件名称、props和事件处理器也需要运行时约定。

重复渲染可能重新执行组件函数，因此渲染表达应保持纯计算，不在其中启动不可控写操作。编译器把描述转成调用，不会自动把业务副作用移到合适生命周期。类型检查可以约束props形状，运行时外部数据仍要解析，三个层次不能混称“JSX已验证”。

## 调试与产物验收

解析报错看loader、扩展名和语法选项；工厂未定义看runtime配置；导入入口缺失看依赖与external；页面不更新则进入框架状态与渲染链。不要只用输出含jsx字符串判断正确，因为压缩和不同runtime会改拼写。应执行受控产物并断言调用参数，再用真实框架验收界面。

Source Map需要从TSX原文穿过类型擦除、JSX转换与打包阶段。最终堆栈若只回到中间JS，说明映射链某处丢失。开发模式能看到源码不代表生产错误平台上传也匹配版本，发布流程要单独检查。

## 练习与验收

将组件加入表达式、布尔props和嵌套子节点，预测工厂调用参数并实际断言。再改成automatic只观察导入入口，不假称已安装真实runtime。验收提交原始TSX、配置、生成代码和受控调用结果，解释编译、类型检查与渲染器各自职责。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：TypeScript编译边界：擦除、检查与运行](./30-TypeScript编译边界.md) · [下一课：环境变量与构建替换：值何时进入产物](./32-环境变量与构建替换.md)
