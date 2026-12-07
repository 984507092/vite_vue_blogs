---
title: AST：用抽象语法树表示代码含义
description: 从节点、遍历、转换与代码生成理解 AST，并分清语法结构、作用域和运行时状态。
track: computer
stage: 07-编译原理
order: 3
date: 2026-12-07
---

# AST：用抽象语法树表示代码含义

## 为什么是一棵树

AST 是 Abstract Syntax Tree，抽象语法树。它把程序中嵌套的表达式、声明与语句组织成节点。表达式 `1 + 2 * 3` 的根节点表示加法，左子节点是 1，右子节点是乘法；乘法节点再连接 2 和 3。树的结构已经表达优先级，不再需要保留每一个括号作为独立节点。

“抽象”意味着重点保存语言结构。与具体语法树相比，AST 通常省略某些分隔符和表面语法，不过实际工具仍可能保存注释、源码范围与额外原始信息。不同解析器的节点命名和字段会有差异，不能把一个库的节点格式视作所有语言的统一标准。

```text
BinaryExpression(+)
├─ NumberLiteral(1)
└─ BinaryExpression(*)
   ├─ NumberLiteral(2)
   └─ NumberLiteral(3)
```

## 遍历与求值实验

下面的树由我们手写，不代表某个真实 JavaScript 解析器的完整格式：

```js
const tree = {
  type: 'BinaryExpression', operator: '+',
  left: { type: 'NumberLiteral', value: 1 },
  right: {
    type: 'BinaryExpression', operator: '*',
    left: { type: 'NumberLiteral', value: 2 },
    right: { type: 'NumberLiteral', value: 3 },
  },
};
function evaluate(node) {
  if (node.type === 'NumberLiteral') return node.value;
  if (node.type !== 'BinaryExpression') throw new Error('未知节点');
  const left = evaluate(node.left);
  const right = evaluate(node.right);
  if (node.operator === '+') return left + right;
  if (node.operator === '*') return left * right;
  throw new Error('未知运算符');
}
console.log(evaluate(tree));
// 7
```

求值器递归访问节点，先取得子树的值，再执行当前操作。这也是树遍历的一种应用。教学实现只处理两种运算；真正运行 JavaScript 还涉及类型转换、对象、异常、作用域、闭包和宿主能力。

## 从代码分析到转换

静态检查器可以找到不符合规则的节点，编译工具可以把某些节点改写为目标环境支持的形式，代码生成器再把树输出为源码。典型工作流是“解析 → 遍历与分析 → 转换 → 生成”，Source Map 连接生成代码与原始位置，帮助调试。

但改变量名不能只替换所有同名节点。两个不同作用域中的 `count` 可能是不同绑定，对象属性名也不一定是变量引用。正确的重命名需要作用域分析，避免变量捕获与遮蔽。AST 提供结构，具体正确性还取决于分析和转换规则。

## AST 不是什么

AST 不等于调用栈：前者描述源码结构，后者描述运行时尚未返回的函数调用。AST 也不是 CPU 可直接执行的机器指令。编译器通常继续生成中间表示、[字节码](./04-字节码.md) 或机器码，具体流程由语言实现决定。

## 自检

1. `1 + 2 * 3` 的乘法节点为什么是加法节点的子节点？
2. 为什么基于 AST 的变量重命名仍然需要作用域信息？

[返回编译原理](./index.md)
