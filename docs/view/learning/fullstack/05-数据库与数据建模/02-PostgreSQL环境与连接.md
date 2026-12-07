---
title: "PostgreSQL 环境与连接：建立可复现沙盒"
description: "区分服务、数据库、schema、角色和客户端，建立只用于课程的连接。"
track: "fullstack"
stage: "05-数据库与数据建模"
order: 2
date: 2026-12-07
sources:
  - https://www.postgresql.org/docs/current/tutorial-install.html
  - https://www.postgresql.org/docs/current/app-psql.html
  - https://www.postgresql.org/docs/current/libpq-connect.html
---

# PostgreSQL 环境与连接：建立可复现沙盒

<MechanismDiagram id="fullstack-database-connection-target" title="数据库连接：先确认正在访问哪一个实例" />

**读图：** 从左上角的主机、端口、库名和角色出发，沿实线建立通道、通过认证，再核对当前数据库与schema。通道可达不表示凭据有效，认证通过也不表示有目标表权限；右侧错误分支要求按阶段定位而不输出密码。提交探针后用新连接复查，才能确认两个终端访问同一份已提交事实。重连可读仍不是服务器重启、备份恢复或存储持久性验收。

## 目标与前置

本课建立独立的 `workspacehub_lab` 教学数据库，并能证明连到的是预期实例。前置是会打开 PowerShell、了解进程和端口。安装器、容器与远程托管都能提供 PostgreSQL，本课不把某一种安装方式当成数据库机制；重点是记录服务版本、端口、数据库名和权限，避免把学习 SQL 误发到真实环境。

## 机制：连接到底连接了什么

一个服务器实例可管理多个数据库；一次普通连接选定其中一个数据库，不能像切换文件夹一样随意跨库查询。数据库内部有多个 schema，用来组织表、函数等对象。角色负责登录和授权，客户端 `psql` 负责发送 SQL；客户端版本与服务器版本是两件事。连接成功仅证明握手和认证完成，不能证明表结构、迁移和业务权限正确。

| 层次 | 本课例子 | 要确认的问题 |
| --- | --- | --- |
| 服务与网络 | 本机端口 5432 | 进程是否启动、是否被其他实例占用 |
| 数据库 | workspacehub_lab | 是否明确选中课程沙盒 |
| schema | public 或各课专属 schema | 未限定表名最终解析到哪里 |
| 角色 | workspacehub_app | 能否执行需要的操作、是否权限过大 |
| 客户端 | psql、Node pg | 超时、TLS 和连接参数由谁配置 |

`search_path` 决定未限定名称的查找顺序，因此教程中的表尽量使用 `schema.table`。它不是租户授权机制；仅靠切换 schema 或前端传来空间编号并不能保障隔离。托管服务通常要求 TLS，证书错误应核对主机名与受信证书，不能以关闭校验作为固定解决办法。

## 可操作示例与预期

以下命令未执行。先安装并启动 PostgreSQL，确认 `psql --version` 可用。以管理员角色连接本机专用开发实例，只创建新的课程角色与数据库；若名称已存在，先核实归属，不覆盖旧库。

```text
psql -h 127.0.0.1 -p 5432 -U postgres -d postgres
```

在该管理员会话分别执行；`CREATE DATABASE` 不放进显式事务块。

```sql
CREATE ROLE workspacehub_app LOGIN;
\password workspacehub_app
CREATE DATABASE workspacehub_lab OWNER workspacehub_app;
```

`\password` 是 psql 元命令，会交互输入密码；它不是可发给 Node 驱动的 SQL。结束管理员会话后，以课程角色重新连接，不把密码写进文章或提交到 Git。

```text
psql -h 127.0.0.1 -p 5432 -U workspacehub_app -d workspacehub_lab
```

```sql
SELECT current_database(), current_user, version();
SHOW search_path;
SELECT inet_server_addr(), inet_server_port();
CREATE TABLE public.connection_probe (
  id bigint PRIMARY KEY, note text NOT NULL
);
INSERT INTO public.connection_probe VALUES (1,'连接验证');
SELECT * FROM public.connection_probe;
```

预期数据库名和角色名均与课程一致，探针查询返回一行。某些本地套接字连接的网络地址可以为空，这不能单独判定失败。重新打开客户端仍能读到数据，才说明内容已经提交并持久保存在该实例；重启验证仍需单独操作和记录。

## 取舍与失败场景

连接拒绝常发生在服务未启动或端口不对；认证失败应区分密码错误、角色不存在、访问规则不匹配；数据库不存在则是目标参数错误。先记录原始错误类别再排查，不在多处反复改密码。数据库 URL 中的特殊字符需要正确编码，调试日志应隐藏密码，`.env` 应加入忽略规则。

本课让课程角色拥有课程库，便于学习 DDL。真实部署通常把迁移角色和运行角色拆开：前者可以改变表结构，后者只获得业务所需权限。容器销毁也不同于数据删除，持久卷是否存在决定数据能否保留；看到容器能重新启动不能推断备份可恢复。

## 练习与验收

记录一次正确连接的数据库、角色和服务器版本，再故意把数据库名改错，解释错误发生在认证还是目标选择阶段。分别在两个终端查询探针，确认它们指向同一实例。验收材料保留脱敏命令、版本和查询结果，不保留密码；本课不声称已替你安装或实际执行。

## 官方参考

- [PostgreSQL 安装入门](https://www.postgresql.org/docs/current/tutorial-install.html)
- [psql 命令与连接选项](https://www.postgresql.org/docs/current/app-psql.html)
- [连接参数与连接字符串](https://www.postgresql.org/docs/current/libpq-connect.html)

[返回全栈课程](/view/learning/fullstack/)
