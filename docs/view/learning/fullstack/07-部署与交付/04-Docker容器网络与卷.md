---
title: Docker 容器网络与卷
description: 追踪容器到数据库的访问路径，区分可写层、绑定挂载与持久卷。
track: fullstack
stage: 07-部署与交付
order: 4
date: 2026-12-07
sources:
  - https://docs.docker.com/engine/network/
  - https://docs.docker.com/engine/network/drivers/bridge/
  - https://docs.docker.com/engine/storage/volumes/
  - https://docs.docker.com/engine/storage/bind-mounts/
---

# Docker 容器网络与卷

<MechanismDiagram id="ops-volume-backup-restore" title="持久卷与恢复：一致性快照、异机保留和业务验真" />

**读图：** 应用通过挂载写入持久数据，备份前按存储协议建立一致性点，生成带时间和校验信息的副本，再保留到独立故障域。右列在新目录或新卷恢复，检查结构、业务样本、版本和访问链，最后才切换服务。箭头表示备份和恢复交接，不意味着边写边复制任意数据库就一致；SQLite WAL 等需要官方备份或适当停写方案。

<MechanismDiagram id="ops-container-network" title="容器网络：宿主端口、服务名和各自的 localhost" />

**读图：** 左列用户通过宿主公开端口进入代理，代理在共享的受限网络里用服务名访问应用；应用访问数据库或 Redis 等依赖也用相应服务名和容器端口。右列提醒每个容器的 localhost 都指向它自己，不是宿主机或另一个容器。箭头表示网络连通路径，不表示同网络已完成认证；不必公开的依赖端口不发布，DNS 与地址变更还需由客户端重连处理。

本课要解决两类常见故障：API 找不到 PostgreSQL，以及重建容器后数据消失。前置是理解镜像、容器与 TCP 端口。下面全部命令只用于新建的 `wh-sandbox` 实验资源；不操作已有容器和卷，也不提供清理现有数据的命令。

## 每个容器都有自己的本机

在常见 bridge 网络中，容器拥有独立网络命名空间。API 容器里的 `localhost` 指向 API 容器自己，并不指向数据库容器，也不是宿主机。用户定义的 bridge 网络提供容器名称解析，同一网络中的 API 可以用 `db:5432` 访问名为 `db` 的 PostgreSQL。

宿主端口发布建立外部入口，例如 `127.0.0.1:13000:3000` 表示宿主本地 13000 转给容器 3000。API 必须在容器内监听适当接口，否则即使端口发布也可能连接失败。内部服务间通信使用容器端口，不需要绕回宿主发布端口。数据库只服务内部 API 时，可完全不发布数据库端口，减少暴露面。

```bash
docker network create wh-sandbox-net
docker volume create wh-sandbox-pg
docker run -d --name wh-sandbox-db \
  --network wh-sandbox-net --network-alias db \
  --mount source=wh-sandbox-pg,target=/var/lib/postgresql/data \
  -e POSTGRES_PASSWORD=lesson-only \
  -e POSTGRES_DB=workspacehub_sandbox postgres:17
```

这里的演示口令不能用于真实服务。示例固定 PostgreSQL 17 的数据目录约定；升级主版本前应重新查阅对应镜像说明与迁移路径。预期 `docker inspect wh-sandbox-db` 中能看到目标网络及挂载；数据库启动完成后，API 连接地址应包含 `db:5432`，而不是 `localhost:5432`。

## 文件存在哪里，决定了重建结果

容器可写层适合可丢弃的临时文件，随容器删除而失去。命名卷由 Docker 管理，可在重新创建容器后继续挂载，适合数据库等持久数据。绑定挂载把宿主明确路径映射到容器，便于开发时查看文件，但容器也可能修改宿主文件，且受宿主路径、UID 和平台差异影响。

只读配置可使用 `readonly` 挂载；数据库目录不能随意改为只读。挂载到镜像中已有文件的路径时，原文件会被挂载内容遮住，容易造成“镜像里明明有配置，启动却找不到”的错觉。

```bash
docker volume inspect wh-sandbox-pg
docker network inspect wh-sandbox-net
docker inspect wh-sandbox-db --format '{{json .Mounts}}'
docker logs --tail 30 wh-sandbox-db
```

以上命令用于观察配置和日志，不等同于数据一致性检查。数据库卷不是备份：误删除表、应用写坏数据、宿主磁盘损坏，都可能同时影响卷中的数据。直接复制正在写入的数据库目录也不必然得到可恢复副本，应采用 PostgreSQL 支持的逻辑或物理备份机制。

## 根据访问路径排查

先画出“浏览器→宿主入口→API 容器→数据库容器”，逐跳验证 DNS、监听地址、端口和认证。连接拒绝通常说明目标没有监听或路径错误；超时可能涉及路由、防火墙或资源；认证失败说明已经到达数据库，应该检查身份与数据库配置。仅凭一种错误就重装 Docker，会丢失真正有价值的证据。

## 练习与验收

向沙盒数据库写入一条任务，在明确保留该命名卷的前提下重建自己的数据库容器，再查询任务。随后故意把 API 的数据库主机改成 `localhost`，记录失败并改回 `db`。验收应交付一张访问路径图、容器端口与宿主端口对照表、挂载清单和重建前后数据证据。能解释为什么内部数据库无需公网端口，以及为什么卷持久化仍需要备份，才说明网络与存储模型已经建立。

官方参考：[Docker 网络](https://docs.docker.com/engine/network/)、[bridge 网络](https://docs.docker.com/engine/network/drivers/bridge/)、[卷](https://docs.docker.com/engine/storage/volumes/)、[绑定挂载](https://docs.docker.com/engine/storage/bind-mounts/)。
