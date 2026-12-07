---
title: satisfies
description: 学习satisfies的静态规则、真实运行边界和可重复实验。
---

# satisfies

<MechanismDiagram id="typescript-compile-runtime-boundary" title="TypeScript 检查与运行时解析的边界" />

**读图：** 左列是项目构建与执行过程，类型检查建立静态约束，生成的 JavaScript 才进入运行环境；类型声明不会自动变成网络输入校验。右列从文件或接口的未知数据出发，经过真实解析器后才构造符合范围与字段规则的业务值。虚线连接数据接收，不表示检查器会在每次请求时重新执行。

satisfies 检查表达式是否兼容目标类型，同时通常保留表达式自身较具体的类型，适合配置表、路由表和字典。它不是强制转换，也不是运行时校验，更不是保证所有场景都完全不影响推断的魔法；上下文仍可能参与推断。

```ts
type Status = 'draft' | 'published'
const labels = {
  draft: '草稿',
  published: '已发布'
} satisfies Record<Status, string>
console.log(labels.draft.toUpperCase())
```

漏掉 published 或拼成 publish 会报错。若使用 const labels: `Record<Status, string>`，也能检查结构，但具体表达式信息可能被目标注解放宽；使用 as 则更像要求检查器相信兼容，行为与目的不同。

## 保留有限键

对外配置需要完整状态覆盖，satisfies 能在新增状态时提醒缺项。配合 as const 可以进一步保留具体字面量和值的只读性，是否需要取决于后续类型运算。不要为了炫技给每个变量都添加，简单局部值推断已经足够时无需额外语法。

配置来自 JSON 时，satisfies 只检查源码表达式的静态类型。如果 input 是 any，它可能失去意义；若是 unknown，需要先解析。编译期配置与运行时外部数据应使用不同验证策略。

练习：定义三种路由权限和完整配置表，添加新权限时验证缺项报错，再比较注解、断言和 satisfies 的推断结果。验收说明它提高配置完整性，但不会检查线上配置文件内容。

## 三种写法解决不同问题

类型注解让变量以目标契约暴露，断言要求检查器相信某种视角，满足约束则检查表达式并尽量保留本身信息。它仍会参与上下文推断，不能绝对说完全不改变表达式类型。选择时看你需要稳定公开边界、保留精确配置，还是有外部证据适配，不把三者当可互换语法。

有限键配置很适合检查覆盖。状态新增后标签表缺项会失败，多余错拼也会提示；宽字符串字典则无法要求某几个必需键。想保留具体值还可能需要常量断言，单用满足约束不保证所有文本值都保持字面量。

## 配置与值推导实验

```ts
type Mode = 'read' | 'write'
const handlers = {
  read: (value: string) => value.length,
  write: (value: string) => value.toUpperCase()
} satisfies Record<Mode, (value: string) => unknown>
console.log(handlers.read('abc').toFixed())
console.log(handlers.write('abc').toLowerCase())
```

目标只要求返回未知，但表达式各函数的实际返回关系仍可使用，分别保留数字与文本能力。若直接把整个变量注解成宽返回，调用方可能只见未知。故意漏write或拼错键，检查应拒绝；真实实现仍需要运行测试。

## 对外部数据不起魔法作用

任意类型可能绕开有价值检查，未知值则需先解析。给JSON结果加满足约束没有创建字段验证，也不会清理秘密。它主要用于源码固定配置，运行导入配置仍需要schema，适用场景要分开。

练习比较三份配置在键与返回推导上的差异，使用类型断言辅助测试而非强制修复。验收说明目标检查、上下文与保留信息如何共同作用，能给出新增状态后缺配置的真实编译反例。

[阶段目录](./index.md) · [TypeScript 路线](../index.md) · [官方手册](https://www.typescriptlang.org/docs/handbook/)

[上一课](../01-类型基础/16-类型断言.md) · [下一课](../01-类型基础/18-enum枚举.md)

