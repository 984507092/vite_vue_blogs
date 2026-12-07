---
title: "TypeScript契约"
description: "用对象类型、联合类型与收窄表达任务状态，明确静态检查与运行校验的边界。"
track: fullstack
stage: "03-前端应用开发"
order: 4
date: 2026-12-07
sources:
  - "https://www.typescriptlang.org/docs/handbook/2/everyday-types.html"
  - "https://www.typescriptlang.org/docs/handbook/2/narrowing.html"
  - "https://www.typescriptlang.org/tsconfig/strict.html"
---

# TypeScript契约

<MechanismDiagram id="typescript-compile-runtime-boundary" title="TypeScript 检查与运行时解析的边界" />

**读图：** 左列是项目构建与执行过程，类型检查建立静态约束，生成的 JavaScript 才进入运行环境；类型声明不会自动变成网络输入校验。右列从文件或接口的未知数据出发，经过真实解析器后才构造符合范围与字段规则的业务值。虚线连接数据接收，不表示检查器会在每次请求时重新执行。

## 目标与前置

TypeScript 在 JavaScript 之上增加静态类型检查，帮助编写代码时发现契约冲突；编译后类型通常被擦除。已有 JavaScript 函数基础后，本篇用任务加载状态学习对象类型与联合类型。示例放入启用 strict 的 Vue TypeScript 项目，执行项目的类型检查脚本；若尚无脚手架，可在 TypeScript Playground 开启严格检查观察诊断。

## 类型描述允许的值

对象类型声明字段及取值范围，问号表示字段可能缺失。联合类型 A | B 表示值可以属于其中一种；unknown 表示尚未确认的值，使用前要检查；any 会绕过大量检查，不能作为处理接口不确定性的默认出口。

类型收窄是编译器根据条件推断更具体类型的过程。带固定标识字段的联合称为可辨识联合，可以把“请求中没有数据、成功必须有数据、失败必须有消息”写成结构规则。比起三个可自由组合的布尔变量，这能减少不可能状态。

## 让状态约束跟着分支走

~~~typescript
// TypeScript 片段，strict: true
type Task = { id: string; title: string };
type LoadState =
  | { status: "loading" }
  | { status: "ready"; tasks: Task[] }
  | { status: "failed"; message: string };

function describe(state: LoadState): string {
  switch (state.status) {
    case "loading": return "加载中";
    case "ready": return "任务数：" + state.tasks.length;
    case "failed": return state.message;
  }
}

const state: LoadState = { status: "ready", tasks: [] };
console.log(describe(state));
~~~

预期输出“任务数：0”。在 loading 分支访问 state.tasks 应出现类型错误，因为该状态没有 tasks。尝试写 { status: "ready" } 也应失败，因为成功态缺少必须数据。诊断内容可能随编译器版本改变，但契约关系不变。

接口 JSON 即使通过 as Task[] 断言，也不会在运行时得到验证。类型断言是开发者告诉编译器“相信我”，不是数据转换器；JSON.parse 的结果应按 unknown 接入，再用运行检查确认。来自 URL、localStorage、表单和第三方服务的数据都属于外部边界。

## 契约应放在哪里

前后端可共享纯数据类型，减少字段名漂移，但前端不应为了导入一个 Task 类型顺带打包数据库客户端和密钥配置。类型共享包应只包含适合两端的声明和必要的纯规则，基础设施实现仍留在服务端。

TypeScript 不替代测试、授权和数据库约束。title:string 不表示标题非空，ownerId:string 也不证明当前用户拥有资源。对外契约变更应同时考虑旧客户端：新增必填字段会破坏旧请求，删除响应字段会破坏消费者。类型检查能帮助定位源代码影响，却无法覆盖未更新的已部署客户端。

错误修复也不应以关闭 strict 或增加任意断言结束。先判断数据是否可能缺失，再用分支表达真实情况。让代码承认不确定性，通常比到处使用非空断言更可靠。

## 练习与验收

给状态增加 empty 或 refreshing 分支，决定它们与 ready 的区别，再检查所有消费者。写一个最小 parseTask，只接受含非空 id 和 title 的对象，返回明确成功或失败。验收时展示一条静态类型错误和一条运行输入错误，说明二者为什么不能互相代替。

## 官方参考

[日常类型](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html) 介绍对象与联合；[类型收窄](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) 介绍分支推断。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
