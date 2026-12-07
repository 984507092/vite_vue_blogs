---
title: API 类型共享
description: 把API 类型共享的原理、完整项目和失败验收串起来。
---

# API 类型共享

<MechanismDiagram id="typescript-compile-runtime-boundary" title="TypeScript 检查与运行时解析的边界" />

**读图：** 左列是项目构建与执行过程，类型检查建立静态约束，生成的 JavaScript 才进入运行环境；类型声明不会自动变成网络输入校验。右列从文件或接口的未知数据出发，经过真实解析器后才构造符合范围与字段规则的业务值。虚线连接数据接收，不表示检查器会在每次请求时重新执行。

前后端共享 DTO 能减少字段名重复，但共享数据库实体会暴露内部字段并耦合存储。公开请求、公开响应和内部实体应分别定义，再由映射函数连接。共享包可以包含 schema、DTO 和协议错误码，不包含数据库连接或服务器秘密。

```ts
type UserEntity = { id: string; name: string; passwordHash: string }
type PublicUser = Pick<UserEntity, 'id' | 'name'>
function toPublicUser(entity: UserEntity): PublicUser {
  return { id: entity.id, name: entity.name }
}
console.log(toPublicUser({ id: '1', name: 'A', passwordHash: 'hidden' }))
```

## 类型不删除字段

直接 return entity as PublicUser 仍会序列化 passwordHash。静态视角变窄，真实对象没变。这个反例说明接口安全必须有运行映射或白名单解析，不能把 Omit 当作数据清洗器。

协议还包括 HTTP 状态、错误结构、分页语义、下载和 SSE。不能把所有接口统一包成 JSON 后破坏流式与文件传输。类型共享应覆盖真正协议，版本演进时让旧客户端有明确兼容策略。

## 生成与维护

OpenAPI 或 schema 生成客户端能降低手工漂移，但生成文件是产物，源协议仍需审查。CI 中检查生成是否更新，运行测试验证服务端真实响应，避免两端共享了同一份错误声明而一起通过编译。

练习：将创建、更新、读取 DTO 拆开，写真实映射并做序列化测试。验收包括秘密字段、旧客户端未知状态和错误响应，不只比较接口定义看起来一致。

## 共享的范围要围绕协议

请求允许哪些字段、响应暴露哪些字段、错误码和分页含义，是前后端真正需要一致的内容。数据库实体包含索引、密码派生、内部状态和关联，不应直接成为公共协议。共享包可以包含纯解析与类型，不包含数据库驱动、服务器环境或模型密钥，避免前端打包意外引入。

静态共享让两个消费者编译时看同一声明，却不能证明后端真实返回相同结构。生成客户端也可能忠实生成一份错误规格，仍需契约运行测试。版本变更先看旧消费者，字段改名、状态和包装变动有实际兼容成本，不仅是更新一个包版本。

## 公共与内部的运行对照

```ts
type Entity = { id: string; name: string; passwordHash: string }
type Public = { id: string; name: string }
function serialize(entity: Entity): string {
  const value: Public = { id: entity.id, name: entity.name }
  return JSON.stringify(value)
}
console.log(serialize({ id: '1', name: 'A', passwordHash: 'fixture' }))
```

输出无哈希，因为实际投影。即使函数参数的类型只要求公共结构，传入实体也可能结构兼容，真实属性并未减少。运行测试搜索序列化字段，才证明没有泄露；只用类型排除不能做到。

## 多种协议不要强行同一种形状

普通JSON、无正文删除、二进制下载和事件流各有契约，统一拦截器不能把所有内容包成JSON。客户端泛型应对应解析器或特定传输处理，而不是声明任意类型就信任。跨语言消费者也不理解TypeScript类型，需要机器规格和真实行为一致。

练习拆创建、补丁和公开响应，分别写schema与映射；新增状态时让两端编译提醒，再测试旧客户端处理未知值。验收说明共享源、生成产物、服务响应和消费者解析四层，知道每层各自需要什么验证。

[阶段目录](./index.md) · [TypeScript 路线](../index.md) · [项目下载](/learning/typescript-lab.zip)

[上一课](../04-工程与边界/06-运行时Schema.md) · [下一课](../04-工程与边界/08-Monorepo类型工程.md)

