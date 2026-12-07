---
title: Hash 哈希
description: 以字段组织对象，理解部分更新、空字段与序列化边界。
---

# Hash 哈希

<MechanismDiagram id="redis-data-models" title="Redis 数据模型：先选择查询语义，再选择结构" />

**读图：** 从要回答的查询选择相应类型，箭头表示选型关系，不是执行流水线。String 适合受控值与计数，Hash 表达字段更新，List 表达两端顺序，Set 表达唯一成员，ZSet 表达成员与分数，Stream 表达可重读事件。下方提示 Bitmap、HLL、GEO 有特定语义边界，不能把压缩统计当完整成员名单，也不能由数据类型推出持久化或分布式可靠性。

## 为什么对象经常使用 Hash

文章详情包含标题、作者和状态。如果每次更新状态都读整个 JSON、改字段、再 SET，两个并发请求可能分别覆盖对方对其他字段的修改。Hash 让一个 Redis 键内部具有多个字段，HSET 可以只更新指定字段。它适合字段相对扁平、经常部分读取或修改的对象。

Hash 字段和值仍是字节序列，没有数据库模式，也没有自动的数字、布尔或日期类型。写入 false 后读取到的是文本而不是 JavaScript 布尔值。应用必须明确编码与解码约定，缺失字段、空字符串和零值分别怎样表达。嵌套对象通常需要序列化成一个字段，不能假定 Hash 自动递归展开。

```text
HSET article:42 title "Redis Hash" authorId "u1" status "draft" views 0
HGET article:42 title
HMGET article:42 title status missing
HINCRBY article:42 views 1
HGETALL article:42
HDEL article:42 status
HEXISTS article:42 status
```

HMGET 保留字段顺序并返回缺失位置。HGETALL 适合规模可控的对象；如果用一个 Hash 装进几百万用户，读全部字段就成为严重的大键操作。Hash 不是“无数量限制的表”，应围绕一个有界业务实体建模。

## 部分更新仍需要并发设计

假设审核模块把 status 从 draft 变成 published，编辑模块稍后用一份旧对象把 status 写回 draft。即使使用 Hash，旧对象整体 HSET 仍然可能覆盖新状态。部分字段写入减少冲突范围，却没有提供条件更新。对状态迁移可使用 WATCH 乐观锁、Lua 比较版本，或在权威数据库中完成校验再失效缓存。

HINCRBY 把同一字段的增量留在服务端执行，可以避免应用端读改写丢失更新。但“阅读计数加一，同时把文章加入今日热门榜”涉及两个结构，需要定义一致性要求。允许最终一致可以异步处理；必须原子协作则要考虑脚本和集群同槽约束。

## 生命周期按对象管理

本课程基础实验使用整个键的 EXPIRE。部分新版本提供字段过期能力，但需要核对服务端版本、客户端支持和复制行为，不能让基础项目暗中依赖。对于整份缓存对象统一到期最简单；如果不同字段有不同生命周期，例如资料与验证码，就应该拆成不同用途的键。

```text
EXPIRE article:42 300
TTL article:42
HSET article:42 title "Updated"
TTL article:42
```

执行实验观察 TTL 是否仍然保留，并与上一课 SET 覆盖的行为比较。规则是围绕具体命令定义的，不能从某个数据类型的经验推导全部命令。应用迁移缓存结构时也应先使用 TYPE 检查，避免旧 String 和新 Hash 共享键名。

## Hash 和 JSON 怎样选

需要整体快照、嵌套结构深、读写总是整份时，JSON String 容易维护；字段扁平、经常局部读取或计数时，Hash 更直接。比较时看一次业务所需命令数、网络字节、字段数量和并发更新方式，而不是只看某个结构的理论内存。

编码测试至少包括中文、空字符串、数字零、布尔假和缺失字段。用户输入不能直接转换成任意 Hash 字段名，应该先做允许字段校验，避免越权修改 ownerId、role 或审核状态。Redis 的字段写入能力不会替应用执行业务权限。

练习：实现文章标题修改和浏览计数两个互不覆盖的操作，再故意使用旧对象批量写回，观察状态如何被覆盖。验收要求解释部分更新解决什么、没解决什么，并写出字段数据字典与缓存过期规则。能执行 HSET 只是掌握了语法，能约束并发、类型和权限才完成了建模。

## 继续学习

[返回本阶段](./index.md) · [Redis 完整路线](../index.md) · [Redis 官方数据结构文档](https://redis.io/docs/latest/develop/data-types/)

