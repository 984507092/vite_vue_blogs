---
title: "SQLite 与真实持久化"
description: "用Node内置SQLite建立表与参数化查询，再注入Nest数据库provider。"
track: "NestJS"
stage: "03-工程化"
order: 13
date: 2026-12-04
sources:
  - https://docs.nestjs.com/data/overview.md
  - https://nodejs.org/docs/latest-v24.x/api/sqlite.html
---

# SQLite 与真实持久化

<MechanismDiagram id="backend-database-transaction" title="事务边界：相关修改共同提交，异常共同回滚" />

**读图：** 左列取得事务连接或限定 tx 客户端，在同一上下文中执行相关读写并检查业务约束；全部成功才 COMMIT。右列由异常或冲突进入 ROLLBACK，随后归还连接或结束事务作用域。箭头表示本地数据库事务的提交控制，不保证网络副作用回滚，也不保证任意隔离级别都消除所有竞争。把回调中的全局客户端调用误当 tx 查询会越出图中边界。

## 目标与前置

前置是配置与DI。本课把内存数组升级为真实SQLite文件。进程退出数组会丢，数据库文件可重开读取。SQLite适合本地和小规模单机应用；同步API会占用事件循环，不适合把长查询当成无成本异步。

Nest对数据库保持中立，可以把任意驱动封装成provider。本路线选择Node24内置node:sqlite，避免一上来同时学习ORM、独立数据库安装与框架。它是原生SQL路线，之后迁移PostgreSQL需要重做驱动、SQL差异和连接管理，不能只换URL。

## 先运行独立数据库

在独立示例目录建立sqlite-lab.mjs：

```js
import { DatabaseSync } from 'node:sqlite';
const database=new DatabaseSync('./lesson.sqlite');
database.exec('CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY, title TEXT NOT NULL)');
const title=process.argv[2]??'SQLite第一课';
database.prepare('INSERT INTO notes(title) VALUES (?)').run(title);
const rows=database.prepare('SELECT id,title FROM notes ORDER BY id').all();
console.log(rows);
database.close();
```

执行 `node sqlite-lab.mjs Nest` 两次，应第二次看见两条记录。再新终端查询：

```sh
node --input-type=module -e "import{DatabaseSync}from'node:sqlite';const database=new DatabaseSync('./lesson.sqlite');console.log(database.prepare('SELECT COUNT(*) AS total FROM notes').get());database.close()"
```

预期total2。Node24不同补丁的SQLite稳定性标签可能变化，出现ExperimentalWarning先核官方文档；本例在24.18.0实际验证，不忽略真实SQL错误。

## 注入项目数据库

完整项目DatabaseService在构造函数读取ConfigService的databasePath，创建目录、打开DatabaseSync、设置foreign_keys/WAL/busy_timeout，再执行迁移。onModuleDestroy关闭连接。全应用共享provider，而不是每个请求打开一个数据库。

prepare中的问号是绑定参数，title含引号也作为数据处理。不要拼接 `"WHERE title='"+input+"'" `，那会产生SQL注入。表名/排序字段通常不能直接参数化，动态选择必须白名单。本项目排序固定、搜索值全部绑定。

## 练习与验收

插入标题 `O'Reilly`，应正常保存而不破坏SQL。关闭后重开仍能读回。增加NOT NULL测试，尝试绑定null应数据库拒绝；输入校验和数据库约束是互补层。

验收区分“内存测试库”和“磁盘文件库”：:memory:便于单元测试但关闭即消失；文件库证明重启持久。若数据库目录不可写，应启动失败，不自动切换内存后继续返回成功。

## 存储承诺从哪里开始

内存数组适合观察方法调用，却不会跨进程保存。文件数据库把状态放到明确路径，关闭后重开能读取，才是本课持久化证据。一个接口返回成功不自动证明磁盘已提交；测试应使用另一连接或重启读取，而不是只查看服务缓存。路径错误导致另建空库，是比数据库损坏更常见的初学问题。

关系表把实体字段、唯一性和关联约束表达在数据库中。应用校验改善错误体验，数据库约束处理并发和其他写入口，二者互补。标题非空、邮箱唯一、拥有者外键都有不同作用；不要因为DTO已经检查，就删掉最终约束。迁移和导入可能绕过HTTP输入层。

同步驱动执行期间占用请求线程，短小查询在学习规模可接受，复杂扫描或大事务会影响所有请求。给方法加异步关键字不会把底层同步计算移走。规模增大时测查询耗时、事件循环延迟与锁等待，再决定异步驱动、工作线程或服务数据库，不用“用了数据库”替代性能分析。

## 参数化与数据类型

绑定参数使用户内容作为值处理，引号不会变成SQL语法。表名和排序表达式通常不能用普通值占位，动态部分必须从固定白名单映射。不要只对某些特殊字符替换后拼字符串，那会在编码、边界与新字段下失效。工具系统同样不允许模型生成任意SQL。

数据库类型与应用对象不完全相同，时间、布尔、空值和标签数组需要映射。当前标签存JSON文本，查询用数据库JSON能力；它方便小项目，但约束、索引和迁移与独立标签表不同。返回对象应转换成公开字段，不把内部列名和密码哈希自动序列化。

读取结果可能缺失，先检查再转换。强制类型断言不让一条不存在记录出现，也不验证数据库被手工改坏的内容。启动迁移保证结构版本，运行映射仍要符合实际表定义。数据库文件只由受控应用管理，手工操作需备份和记录。

## 连接生命周期与并发

全应用共享一个明确provider管理连接，使用者不每请求新建关闭。关闭应用后再删除临时文件，尤其写前日志侧文件仍可能打开。测试清理顺序错误不应被忽略，它揭示真实资源拥有权问题。

写前日志改善某些读写并发，不代表无限写者或没有锁。等待超时只是让竞争有界，不是自动重试业务；长事务会占锁，事务内不应等待外部模型或网络。把外部调用放在提交之外，并设计失败后怎样协调，后续Outbox课程继续展开。

## 备份与迁移边界

运行中只复制主文件可能遗漏尚在日志里的提交，学习阶段最简单是正常停机后备份整个数据目录。在线备份要用专门支持并实测恢复，不能把系统复制成功当一致快照。恢复后核对版本、条数和已知内容，不能只看文件大小。

迁移到其他数据库涉及SQL方言、类型、连接、事务隔离与部署，不是改一个地址。仓库接口可减少业务传播，但不能消除这些语义差异。先固定当前行为测试，再在目标驱动上重复验证。

## 练习与验收

插入带引号中文标题，重开读取；制造唯一冲突和外键失败，观察应用状态；给查询增加大量样本测耗时，别用空表证明性能。记录数据库绝对路径与连接关闭结果。

通过标准是能解释数据怎样从DTO映射到绑定参数、表约束、提交和返回对象，知道内存库与文件库证据不同。持久化不是有一个数据库文件，而是可重建、可验证、可恢复的状态管理。

## 继续学习

[上一课](../02-核心能力/06-配置与启动校验.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](../03-工程化/02-迁移索引与事务.md)

