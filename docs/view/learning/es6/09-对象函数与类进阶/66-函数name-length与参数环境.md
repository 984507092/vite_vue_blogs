---
title: "函数反射：name、length与参数初始化"
description: "函数反射：name、length与参数初始化的执行机制、反例与工程边界。"
track: es6
stage: 09-对象函数与类进阶
order: 66
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-function-instances
---

# 函数反射：name、length与参数初始化

<MechanismDiagram id="es6-curry-argument-branches" title="柯里化：参数收集与独立分支" />

**读图：** 固定目标参数数后，每次调用把新参数与已有参数组合为新数组；未满足时返回新的收集闭包，满足后才调用原函数。两个偏应用分支不能共享可变参数列表，否则一次调用会污染下一次。图不提供占位符或构造调用，也不自动保留任意动态this。

**标准范围：ES2015相关规则。** 实验使用 Node.js 24，保存为独立 .mjs 文件。

## 反射信息不是业务schema
前置是默认参数、rest和箭头。函数name便于诊断，常由定义位置推断；length描述第一个带默认值的参数之前的形参数量，不计rest。它不是调用时传入数量，也不是接口必填项清单。压缩、绑定和包装可能改变这些属性，不能靠它们自动推导权限或路由协议。

默认参数从左到右初始化，后面参数可用前面已完成的值；前面读取后面尚未初始化参数会失败。复杂默认列表还有与函数体声明分离的环境规则，函数体后来声明helper不代表参数初始化阶段能使用它。

## 完整实验
保存 function-meta.mjs，执行：
```js
import assert from 'node:assert/strict'
function task(first, second = 2, third, ...rest) { return [first, second, third, rest] }
assert.equal(task.length, 1)
assert.equal(task.name, 'task')
assert.equal(task.bind(null, 1).length, 0)
assert.deepEqual(task(1, undefined, 3, 4), [1, 2, 3, [4]])
function forward(first = second, second = 1) { return first }
assert.throws(() => forward(), ReferenceError)
console.log('signature reflection is not input validation: passed')
```
预期通过。bind预填参数会影响可见length，却没有创建新的业务校验。包装器若丢失return或this，同样可能破坏调用契约，即便name看起来仍类似。

## 运行时参数与静态意图
实参数量可以超过或少于形参，普通JavaScript不会按length拒绝；必需字段应由明确解析器验证。TypeScript元组可表达静态签名，仍不检查网络数据。函数命名也不应成为安全白名单，攻击者可提供同名函数或修改对象属性。

调试时用name定位人类可读线索，用稳定操作ID和结构化上下文区分任务。错误堆栈显示匿名或压缩名字时，Source Map和调用关系比名称匹配更可靠。反射是观察工具，不是完整类型系统。

## 练习验收
对默认参数在不同位置、rest、箭头和bind各记录name/length，再给同一函数传零项和多项。写一个显式字段schema，说明它比length多证明哪些事实。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：空值合并：缺省政策与假值保留](./65-空值合并.md) · [下一课：尾调用：尾位置、优化与蹦床执行](./67-尾调用与蹦床.md)

