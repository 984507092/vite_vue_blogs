---
title: rest 剩余参数
description: 逐步理解rest 剩余参数，运行完整例子并分析反例。
---

# rest 剩余参数

<MechanismDiagram id="es6-call-receiver-and-lexical-this" title="函数调用：动态接收者与词法this" />

**读图：** 左列是普通方法由调用方式取得接收者，再由Reflect.apply显式转发；右列是箭头在定义时取得外层this，call与bind不能改写该来源。两列是对照，不是箭头从普通方法自动转换而来。rest收集参数只处理实参列表，不自动保留this和返回契约。

## 收集调用时剩余的实参

函数参数中的 ...values 把剩余实参收集成真正数组。它与 arguments 类数组不同，可以直接 map、filter 和 reduce，也只包含指定位置之后的参数。rest 必须位于参数列表最后；把它放在中间并期待解析器猜边界不符合语法。

```js
function sum(label, ...values) {
  if (!values.every(value => typeof value === 'number' && Number.isFinite(value))) {
    throw new TypeError('只接受有限数字')
  }
  return { label, count: values.length, total: values.reduce((total, value) => total + value, 0) }
}
console.log(sum('小计', 1, 2, 3))
console.log(sum('空输入'))
```

输出总和六与零。空输入时 reduce 提供初始值，避免空数组报错；收集成数组不意味着元素可信，因此先校验。无限参数也不是无限容量，批量接口仍要限制项数和数据量，防止客户端一次提交过多工作。

## rest 与 arguments

普通函数有自己的 arguments，箭头函数没有，会沿词法环境寻找。默认参数、rest 和严格模式等也影响旧式实参与形参关联，建议现代代码使用显式命名参数与 rest，避免依赖 arguments 某个位置改动是否同步到命名参数的历史细节。

rest 数组是新数组，但数组元素若为对象，仍共享原引用。函数内部修改 values[0].name 可能改变调用者数据。包装日志或事件函数时，要明确是否允许修改参数，不把新数组误当作深拷贝。

## 包装函数需要保留语义

一个转发器 function (...args) { return target(...args) } 能转发参数和结果，但普通函数的 this 还要通过 apply 或 Reflect.apply 保留。若忘记 return，会切断 Promise 链和返回契约；若捕获所有错误却不再抛出，又会让调用者误以为成功。

对类型系统来说，TypeScript 可以用元组参数保存参数关联，但那是静态层扩展。本课的 rest 是 ES2015 运行语义，不能把 TS 的 ...Arguments 泛型写法当作浏览器直接可运行代码。

## 写一个保持接收者的转发器

包装器经常用来加耗时统计、校验或日志，但它不能只保留参数个数。普通对象方法可能依赖接收者，返回的值也可能是供调用者继续组合的 Promise。`Reflect.apply` 把目标、接收者和参数数组显式分开，适合检查这三个输入是否完整地传递了。

```js
function forward(target) {
  return function (...args) {
    if (args.length > 10) throw new RangeError('Too many arguments')
    return Reflect.apply(target, this, args)
  }
}
const counter = {
  total: 1,
  add: forward(function (...values) {
    this.total += values.reduce((sum, value) => sum + value, 0)
    return this.total
  })
}
console.log(counter.add(2, 3), counter.total)
```

执行 `node forwarding.mjs` 输出 `6 6`。外层返回普通函数，让调用时的 `counter` 成为接收者；内层 rest 再独立收集加数。若把外层返回函数换成箭头，`this` 会来自创建包装器的环境，示例就可能失败。若删除 `return`，状态仍会改变，但调用者拿到 `undefined`，因此只检查副作用不足以验收包装器。

对于批量数据，应优先接受一个有明确上限的数组，再逐条校验，而不是让调用者把所有条目展开为实参。引擎的调用参数上限发生在进入函数之前，函数内部检查 `args.length` 无法挽救一次已经超限的调用。rest 的便利适用于小型可变参数接口，不能替代批量协议设计。

声明 rest 不会改变调用者传参的契约：缺少固定参数时，它仍是 `undefined`，剩余数组也可能为空。用 `function publish(topic, ...events)` 设计接口，应分别校验主题是否有效、事件项数是否有界、每项结构是否合规，不能只检查数组非空。rest 本身不计入函数的 `length`，该属性因此也无法代替协议文档。调试转发调用时同时记录必要的参数类型与数量，避免打印完整敏感对象；任何包装层都应保留错误和返回值供上层处理。

## 练习与验收

实现一个统计器，固定第一个参数为统计名称，剩余参数都是记录。测试零条、非法值和对象引用共享，再写一个保留 this 与返回值的包装器。验收能区分收集参数、调用展开、类数组对象和深度复制，也能解释为什么包装器可能悄悄破坏异步调用。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：默认参数](./07-默认参数.md) · [下一课：spread展开语法](./09-spread展开语法.md)

