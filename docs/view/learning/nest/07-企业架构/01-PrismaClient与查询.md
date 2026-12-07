---
title: "Prisma Client：从Schema生成到受权查询"
description: "从机制、完整实验与失败验收学习Prisma Client。"
track: "NestJS"
stage: "07-企业架构"
order: 35
date: 2026-12-04
sources:
  - https://docs.nestjs.com/data/prisma.md
---

# Prisma Client：从 Schema 生成到受权查询

<MechanismDiagram id="nest-resource-authorization" title="授权链：可信主体、动作策略与资源范围同时成立" />

**读图：** 请求先验证凭证得到可信主体，再确认当前租户成员关系和动作策略；查询时继续把 owner 或 tenant 条件带入数据库。右列拒绝出口分别代表身份无效、动作禁止或资源不在授权范围。箭头表示授权证据的建立顺序，不把客户端 ownerId、角色头或猜到资源 ID 当证据。RBAC 给动作权限，ABAC 还可检查资源状态和关系，缓存与后台任务也必须保留同一范围。

## 目标与前置

前置SQLite、迁移和Nest provider。本课把原生SQL路线扩展为Prisma路线，理解声明模型、生成客户端、迁移和驱动适配器各自职责。ORM提供类型化查询与映射，不自动解决权限、事务边界或数据库性能。原知识库仍保留已验证node:sqlite实现，本课在下载包labs/prisma独立子项目练习，不改主项目依赖。

当前官方Nest文档采用Prisma七代驱动适配器方案。本实验精确固定客户端、CLI和SQLite适配器同一补丁，避免安装到预发布八代。配置文件、生成器与旧版文章不同，跟随本实验清单与官方当前文档，不把旧地址字段照搬进新schema。

## 可运行目录和命令

下载知识库项目后进入labs/prisma：

```sh
npm ci
npm run migrate
npm test
```

迁移创建本地lesson.db和迁移目录，测试生成客户端、严格编译并执行。预期输出Prisma查询、归属与事务验证通过，测试最后清理自己创建的行。首次安装需要网络和适合平台的SQLite驱动，失败应看实际安装错误，不把原主项目切换到半安装状态。

模型的核心如下，完整文件在实验目录：

```prisma
generator client {
  provider = "prisma-client"
  output = "./generated"
  moduleFormat = "esm"
}
datasource db {
  provider = "sqlite"
}
model Article {
  id String @id
  ownerId String
  title String
  audits Audit[]
  @@index([ownerId, id])
}
model Audit {
  id String @id
  articleId String
  action String
  article Article @relation(fields: [articleId], references: [id])
}
```

生成器产生源码，schema描述结构，配置文件提供数据源网址，驱动适配器连接数据库。生成不是迁移，迁移不是业务启动；缺一步可能有类型但没表，或有表但客户端旧。干净安装与持续集成都要先生成再编译，生成目录通常不提交，迁移历史需要保留。

## 客户端查询与公开数据

客户端构造传适配器，查询用where、select和orderBy明确范围。用户身份来自Guard，不能把正文ownerId直接放where。按id读取还要限定owner，列表总数和条目同条件；ORM不会知道当前用户是谁。返回select只选公开字段，尤其用户实体不把密码哈希自动给客户端。

查询构建器的类型减少拼写错误，不保证业务正确。一个忘记owner条件的查询仍完全类型正确；一个每条文章再查作者的循环也可能编译成功却产生大量查询。观察实际SQL数量和耗时，批量关联、投影与索引按用例选择，不把ORM当性能魔法。

## Nest接入方式

把客户端放在单例provider，注入经过校验的配置，应用关闭时disconnect。不要每请求创建连接，也不要让Controller知道适配器细节。测试可用临时库或独立实验库，生产网址与权限最小化。数据库方言、时区和隔离不同，换PostgreSQL需重新迁移与验证，不只是改地址。

当前实验用固定本地教学文件，无真实账号秘密。正式环境网址从服务器配置，避免提交密码；记录驱动与数据库版本，更新CLI和client保持兼容。开发迁移命令不在生产随意执行，发布使用审查过迁移并有备份恢复。

## 调试与练习验收

客户端找不到检查生成路径、模块格式和扩展名；表不存在检查迁移目标文件；查询为空检查owner与数据源；类型和表不一致检查是否重新生成。不要删数据库解决所有错误，先保留数据与迁移证据。

练习加可选summary字段，追加迁移、生成、编译并验证旧行保留；再为owner条件写两用户测试。验收能解释四个阶段，知道生成类型不能替代运行校验与权限，能从干净目录完成真实持久查询。

## 数据访问层的审查练习

把公开查询的select列出来，说明每个字段为何需要。用户表尤其不能默认返回全部列，密码派生值虽然不是明文仍不应公开。查询记录必要耗时与模型名即可，绑定参数可能含私人正文，默认日志不输出所有值。

为每个仓库方法写契约测试：创建后重开可读、其他owner不可见、不存在如何表示、分页总数一致、冲突如何映射。内存替身可以让用例快速跑，但只有真实适配器测试能证明数据库映射。两者通过不相互替代。

实验的安装脚本策略也影响首次运行，固定版本原生驱动和引擎需要受控构建。包内README记录npm批准与重建方式，不建议对所有未知依赖全开脚本。验收保留生成、迁移和真实查询三份输出，才能定位环境与业务不同问题。

## 继续学习

[上一课](../05-高级进阶/04-测试替换与外部协议.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](../07-企业架构/02-Prisma事务与并发.md)

