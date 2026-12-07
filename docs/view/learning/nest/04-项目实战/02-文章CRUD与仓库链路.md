---
title: "文章 CRUD 与仓库链路"
description: "追踪Controller、Service和SQLite事务，维护归属与审计一致性。"
track: "NestJS"
stage: "04-项目实战"
order: 20
date: 2026-12-04
sources:
  - https://docs.nestjs.com/data/overview.md
---

# 文章 CRUD 与仓库链路

<MechanismDiagram id="backend-database-transaction" title="事务边界：相关修改共同提交，异常共同回滚" />

**读图：** 左列取得事务连接或限定 tx 客户端，在同一上下文中执行相关读写并检查业务约束；全部成功才 COMMIT。右列由异常或冲突进入 ROLLBACK，随后归还连接或结束事务作用域。箭头表示本地数据库事务的提交控制，不保证网络副作用回滚，也不保证任意隔离级别都消除所有竞争。把回调中的全局客户端调用误当 tx 查询会越出图中边界。

## 本课目标

先启动完整项目。本课沿一条文章资源追踪控制器、DTO、服务和数据库，不再只看某层代码。HTTP边界提取可信user.id，service确保资源属于当前用户，SQL和审计在同一事务提交。

ArticlesController不写SQL，只将参数传入ArticlesService。当前示例把SQL集中在service，数据库provider管理连接；项目规模更大时可抽专门repository，但不需要为了层数先做空转发。

## 完整生命周期操作

```powershell
$base='http://127.0.0.1:3200/api'
$credentials=@{email='reader@example.com';password='classroom-long-password'}|ConvertTo-Json
$login=Invoke-RestMethod "$base/auth/login" -Method Post -ContentType 'application/json' -Body $credentials
$headers=@{Authorization="Bearer $($login.data.accessToken)"}
$json=@{title='CRUD文章';body='正文应保留';tags=@('实践')}|ConvertTo-Json
$created=Invoke-RestMethod "$base/articles" -Method Post -Headers $headers -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($json))
$id=$created.data.id
$patch=@{title='仅更新标题'}|ConvertTo-Json
$updated=Invoke-RestMethod "$base/articles/$id" -Method Patch -Headers $headers -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($patch))
$updated.data
Invoke-RestMethod "$base/articles/$id" -Method Delete -Headers $headers
```

预期正文保留、title改变、时间更新，删除204。之后同id GET为404。使用上一课注册的账号；若库是新的先注册。不要复制随机他人的id当作自己的资源。

## 事务中的顺序

create生成UUID和时间，插入文章、插入created审计、读取返回资源，提交后才响应；update先按owner查旧值，合并实际字段、UPDATE和updated审计；delete先查归属、删除并写deleted审计。audit不依赖文章外键，因此删除后的历史仍存在。

所有输入值使用prepare绑定；owner_id同时出现于读和写条件。不能只在get鉴权，却用不带owner的UPDATE去修改另一条id。没有异步操作插进同步事务，避免COMMIT比业务Promise更早完成。

## 练习与验收

尝试空PATCH、title=null、额外ownerId，预期400；另一用户同id读写删均404。检查数据库audit_events有created/updated/deleted事件。可以用单独DatabaseSync只读查询演示，但不要在服务运行时手工写入破坏状态。

项目已有审计失败回滚测试。验收时能画出请求链路，解释201发生在何时，说明事务保护文章与审计而非外部网络通知。若要发邮件，应使用提交后任务或outbox，不能声称SQLite回滚会撤销已经发送的邮件。

## 用例从协议进入事务的过程

控制器拿到已验证DTO与可信用户，调用服务；服务检查资源范围并执行数据库动作；事务共同提交文章与审计；公开映射移除内部字段；框架包装返回。每层都有不同失败，输入非法不进事务，资源无权不写审计，系统失败不返回成功。沿这个顺序读代码，比按文件名挨个看更容易理解。

数据库provider拥有连接和事务工具，服务拥有业务步骤。当前SQL在服务中便于教学，规模扩大可抽仓库，但应保留同一事务边界，不能仓库各自自动提交导致文章和审计分离。结构重构必须用回滚测试保护，而不是仅移动文件后看编译通过。

创建生成标识与时间，返回时已提交；读取只映射不修改；更新保留创建时间并只替换实际字段；删除移除文章仍保留审计动作。审计不是全文快照，删除后不能从动作名自动恢复正文。产品能力要按实际数据结构描述。

## 归属条件要出现在所有查询

服务读取按资源和用户共同限定，更新删除也同样。先查权限后用仅资源标识写入，虽然在当前稳定拥有者场景可能看似正常，仍容易在未来转移或重构时留下缺口。让受权条件靠近实际操作，审查和测试都更直接。

列表与总数不能漏用户条件，搜索与工具也不能绕过。模型提出合法资源标识不是授权；用户正文带拥有者字段拒绝。以后多租户加入租户条件时，同样贯穿每个入口，不能只改一个详情方法就算完成。

## 局部更新与竞争

省略字段表示保持，空正文与空标签表示清空，空标题拒绝。空对象更新没有业务动作，应报客户端错误而非写一条无意义审计。明确空值拒绝，避免映射类型默认跳过造成意外接受。测试正反两侧，确认错误后原记录与时间不变。

事务保护单次操作，不自动防止两个人基于旧页面覆盖。需要版本字段和条件更新可返回冲突，让客户端重新加载；当前示例没有乐观版本保护，不能因用了事务就说所有并发编辑安全。唯一约束和外键也各有范围，不能互相替代。

## 审计失败与外部副作用

故意让审计插入失败，文章必须回滚；这是测试事务边界的直接证据。若业务还要发送邮件，数据库回滚不会撤销已发邮件，不能把外部操作放进事务就声称原子。后续Outbox把提交事件与业务写入一起保存，再可靠投递，属于独立机制。

事务内保持短小，不等待模型、网络和人工。同步驱动占用事件循环，长事务还占写锁；大量正文或全表扫描会影响其他请求。必要时限制大小、优化查询并选择合适驱动，不把框架异步方法当底层不阻塞保证。

## 调试与练习验收

按一条文章标识记录请求、服务参数、SQL条件、审计动作和公开返回。数据不变先检查正确用户、标识、DTO实际字段和运行产物，再查数据库，不直接手工改表掩盖错误。用临时库重现故障，保留原资料。

练习增加版本字段的设计说明，写明冲突触发、状态和客户端行为，再考虑实现。当前验收先完整CRUD、跨用户、空更新与审计回滚，重开文件核对。能解释每个成功是在何时提交、每个失败留下什么状态，才算真正掌握链路。

## 继续学习

[上一课](../04-项目实战/01-知识库需求与完整启动.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../04-项目实战/03-搜索分页与数据契约.md)

