---
title: 表单 Schema 系统
description: 把表单 Schema 系统的原理、完整项目和失败验收串起来。
---

# 表单 Schema 系统

<MechanismDiagram id="typescript-compile-runtime-boundary" title="TypeScript 检查与运行时解析的边界" />

**读图：** 左列是项目构建与执行过程，类型检查建立静态约束，生成的 JavaScript 才进入运行环境；类型声明不会自动变成网络输入校验。右列从文件或接口的未知数据出发，经过真实解析器后才构造符合范围与字段规则的业务值。虚线连接数据接收，不表示检查器会在每次请求时重新执行。

表单字段用判别联合描述：text 字段有 required，number 字段有 minimum。kind 决定可读取的配置，避免每个字段都拥有一堆可选属性。运行输入是 unknown，validateForm 根据 schema 生成规范化结果或字段错误。

## 限定而不是执行任意表达式

项目只支持文字和数字两种字段，不执行用户传来的 JavaScript。字段 key 采用受控格式，拒绝重复与 __proto__、constructor、prototype，防止对象写入出现危险属性。schema 本身也要解析，不能仅因为它声明为 Field[] 就信任外部导入。

数字字段要求有限 number 并检查最小值，文本字段 trim 后检查必填。是否允许空可选文本、是否自动转换字符串数字，应由协议说明。隐式 Number('') 会得到零，可能把未填写误当有效，因此项目不做盲目转换。

## 静态推导与动态表单

编译期固定 schema 可以进一步推导具体值键，运行时任意用户 schema 则无法在编译前知道所有字段。应区分固定开发配置与动态数据库配置，不能声称所有低代码表单都能得到完全字面量类型。动态场景依赖运行解析与受控结果类型。

练习：添加 select 字段，明确 options 和非法值校验，类型分支与运行逻辑同时扩展。验收覆盖重复键、危险键、缺失、错误类型和边界值，不只演示填写正确时成功。

## 固定schema和动态schema是两个世界

开发时固定字段表可通过字面量推导精确键，用户运行时导入的配置在编译前未知，只能由解析器建立受控结构。不能宣称低代码用户随意新增字段后，早已编译的代码自动获得字面量成员。动态结果使用字典与运行规则，固定表单可另加更强静态推导。

每种字段kind对应专属配置，文本需要必填规则，数字需要下限；将所有配置都可选会形成数字字段没有下限等非法组合。新增类型时联合与运行分支一起改，穷尽检查可帮助，不替你实现选项校验。

## 实际表单解析

```ts
import { validateForm } from './form.js'
import type { Field } from './form.js'
const fields = [
  { key: 'title', label: '标题', kind: 'text', required: true },
  { key: 'count', label: '数量', kind: 'number', minimum: 0 }
] satisfies readonly Field[]
const result = validateForm(fields, { title: '  课程  ', count: 0, ignored: 'not copied' })
console.log(result.ok ? result.value : result.error)
const invalid = validateForm(fields, { title: '', count: -1 })
console.log(invalid.ok ? invalid.value : invalid.error)
```

预期标准化标题与零，额外字段不复制；非法输入按字段返回错误。当前可选文本仍要求提供文本值，只是不要求非空，这个语义要说明，不能把required:false误读为完全可省略。数字文本不自动转换，避免空串变零。

## schema自身也需要可信

当前fields来自固定源码，类型保证两种字段结构；若从文件导入，还需验证kind、label、minimum与required。项目目前只对键名、重复和危险名称做运行防护，不是完整外部schema导入器。未知kind不能安全落入数字分支，动态入口应先解析，不靠断言。

字段键防危险原型相关属性，输出使用允许字段，错误不要回显秘密原值。请求体、字符串与字段数量也有资源预算，本小例未实现全部上限，生产补明确策略。禁止执行用户表达式，验证规则采用有限白名单，不把表单配置变任意代码。

练习加select字段、合法选项与未知选项测试，再区分schema错误和用户输入错误。验收包括重复键、危险键、缺失、零与错误类型，知道静态表单和动态配置各由哪层保证。

[阶段目录](./index.md) · [TypeScript 路线](../index.md) · [项目下载](/learning/typescript-lab.zip)

[上一课](../05-完整项目/06-状态管理与快照.md) · [下一课](../05-完整项目/08-项目验收与扩展.md)

