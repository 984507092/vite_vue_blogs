---
title: AST：从文本语法到可变换结构
description: 通过解析与节点遍历理解词法位置、结构匹配和语义安全转换。
track: engineering
stage: 01-模块与编译原理
order: 4
date: 2026-12-04
sources:
  - https://babeljs.io/docs/babel-parser
  - https://babeljs.io/docs/babel-traverse
---

<MechanismDiagram id="engineering-ast-transform-boundaries" title="源码转换：AST、生成与独立检查" />

**读图：** 左列按解析、访问转换、生成和运行组成语法处理链，Source Map把生成位置连接回源码。右列是独立检查路径：类型检查可以拒绝语法合法但类型错误的程序，运行时解析再验证外部未知输入。横向虚线表示同一项目需要额外检查，不表示Babel、SWC或Oxc默认替你运行完整TypeScript检查器。

# AST：从文本语法到可变换结构

## 为什么不是字符串查找

前置是模块依赖图与函数作用域。AST是抽象语法树，用节点表达程序结构，例如变量声明、调用表达式和字符串字面量。解析器把源码变成结构，转换器选择节点修改，生成器再输出代码。这不是所有空白和注释原封不动保存的文本树，也不是程序执行后的对象图。

一个变量名可能出现在注释、字符串、属性键和真正标识符位置，用全局替换会把它们一起修改。AST可以先判断节点种类、父子位置与绑定关系，再决定是否改动。它降低的是结构识别成本，不能自动保证转换语义正确；错误地重命名有遮蔽的绑定仍会改变程序。

## 完整结构实验

下载 [实验室](/learning/build-tool-lab.zip)，安装后在根目录保存 `ast.mjs`，执行 `node ast.mjs`。以下使用锁定 Babel解析器，不依赖浏览器。

```js
import { parseSync } from '@babel/core';
const ast = parseSync('const answer = 1 + 2;', { configFile: false, sourceType: 'module' });
const statement = ast.program.body[0];
const declaration = statement.declarations[0];
console.log(statement.type, declaration.id.name);
console.log(declaration.init.type, declaration.init.operator);
console.log(declaration.init.left.value, declaration.init.right.value);
```

预期 VariableDeclaration/answer、BinaryExpression/+、一和二。根节点包含程序，程序体包含声明，声明里的 init 是表达式。数字字面量是叶节点之一，二元表达式则连接左右子树；读清这个层次，才能理解visitor匹配的是哪个结构，避免把声明与声明中的表达式混称一个节点。

## 解析成功证明了什么

解析阶段检查语法，不能证明变量已声明、类型匹配或业务合法。`const amount = unknownName + 1` 可能合法解析，执行却出现引用错误；TypeScript语法也可能由专用选项解析，但这不等于完成类型检查。需要区分词法/语法错误、绑定分析、类型诊断和运行错误，它们可以由不同工具负责。

解析选项会改变可接受语言：script与module、JSX与普通JS、TS与JS都有各自规则。不要为了“能解析”盲开所有插件，项目应按文件扩展名和实际语法定义入口。否则一处本应失败的混合语法可能被工具宽松接受，直到下游才出错。解析器升级也应结合目标语法样本验证。

## 节点修改需要上下文

visitor提供节点位置与父子关系，有些工具还提供作用域、绑定、替换与路径工具。把标识符 `x` 全部改成 `y`，可能撞上已有局部变量；把函数调用替成常量，可能删掉参数求值的副作用。转换前先写输入、期望输出与语义前提，再实现精确匹配。

节点通常还带源码位置。位置可用于错误标注和Source Map，但生成新节点后映射需要正确维护。简单改树再输出能产生可执行代码，却可能让堆栈指向错误行；调试质量是转换交付的一部分。Babel、Oxc和SWC节点格式也不完全相同，不能把一个工具节点未经适配传给另一个生成器。

## 调试和性能边界

先打印最小节点的type与关键字段，再使用AST查看结构，不要把巨大树直接写满终端。解析大量文件有CPU和内存成本，缓存应关联源码、选项与工具版本；只缓存文件路径会复用旧结构。插件如果保存全局节点引用，还可能让已经完成的构建无法释放。

当转换结果错误，先独立验证输入能正确解析，再检查visitor是否命中预期次数，最后验证生成代码实际执行。仅比较格式化后文本不够，输出行为和错误位置也要测试。语义复杂的优化应限制范围，不用一个教学替换器冒充完整压缩器。

## 练习与验收

将声明初始化改成调用表达式和对象字面量，记录AST层级差异；再在字符串里写相同的变量名，说明为何不会成为同一标识符节点。验收提交解析命令、节点输出与一个语法错误样本，解释结构、语义和运行三层的区别。下一步用Source Map把转换后的代码重新连接到源位置。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：模块依赖图：入口、边与失效传播](./03-模块依赖图.md) · [下一课：SourceMap：转换产物如何定位源码](./05-SourceMap源码映射.md)
