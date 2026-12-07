---
title: Compose 编排
description: 用声明式配置组织单机 API、数据库与健康依赖，理解启动与就绪的差别。
track: fullstack
stage: 07-部署与交付
order: 5
date: 2026-12-07
sources:
  - https://docs.docker.com/compose/intro/compose-application-model/
  - https://docs.docker.com/compose/how-tos/startup-order/
  - https://docs.docker.com/reference/compose-file/services/
---

# Compose 编排

<MechanismDiagram id="fullstack-compose-readiness" title="Compose：声明顺序、依赖健康与运行期恢复" />

**读图：** 先按声明创建隔离项目、网络与卷，再启动数据库并执行健康探测。只有依赖满足指定的健康条件，API 才进入启动路径；API 还须验证自己的迁移与依赖，不能把数据库能接连接当成所有业务表已可用。下方失败出口区分健康未通过与运行期依赖失效。数据库后来重启时，应用仍需有限重试、重连和清楚的不可用状态，Compose 的启动顺序不能替代这些恢复协议。

<MechanismDiagram id="ops-container-network" title="容器网络：宿主端口、服务名和各自的 localhost" />

**读图：** 左列用户通过宿主公开端口进入代理，代理在共享的受限网络里用服务名访问应用；应用访问数据库或 Redis 等依赖也用相应服务名和容器端口。右列提醒每个容器的 localhost 都指向它自己，不是宿主机或另一个容器。箭头表示网络连通路径，不表示同网络已完成认证；不必公开的依赖端口不发布，DNS 与地址变更还需由客户端重连处理。

目标是把手动启动 WorkspaceHub 各个服务的步骤转为可以审查的声明文件。前置是完成镜像、容器网络和卷的学习。Compose 很适合一个开发环境或规模受控的单机部署；它不会自动把单机变成跨主机高可用集群。本课示例是独立沙盒，不应在已有生产 Compose 项目里直接粘贴执行。

## 声明服务关系

Compose 文件描述服务、网络、卷与配置。`docker compose up` 根据文件和已有状态创建或重建资源，服务名同时可作为默认项目网络内的解析名称。数据库容器 IP 可能变化，API 应依赖 `db` 这个稳定名称。项目名用于区分多套资源，因此练习统一显式使用 `-p wh-sandbox`，减少与其他环境相撞。

下面假定当前沙盒已构建 `workspacehub-api:lesson`，支持 `PORT`、`DATABASE_URL`，并在 `/api/health/ready` 检查必要依赖。

```yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_DB: workspacehub_sandbox
      POSTGRES_USER: wh
      POSTGRES_PASSWORD: lesson-only
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U wh -d workspacehub_sandbox"]
      interval: 5s
      timeout: 3s
      retries: 10
  api:
    image: workspacehub-api:lesson
    environment:
      PORT: "3100"
      DATABASE_URL: postgresql://wh:lesson-only@db:5432/workspacehub_sandbox
    ports:
      - "127.0.0.1:13100:3100"
    depends_on:
      db:
        condition: service_healthy
volumes:
  pgdata:
```

口令只用于没有真实数据的隔离练习。实际部署使用秘密注入，并核对所选 PostgreSQL 镜像主版本的数据目录约定。API 的健康检查还需要单独配置；此处只强调数据库依赖，不表示 API 自动有健康状态。

## 启动顺序不能代替恢复能力

“容器启动”表示进程已经启动，“健康”表示探测满足约定，“业务可用”还要通过用户路径证明。`service_healthy` 能避免 API 过早启动，但数据库以后重启时，Compose 不会替业务层修复所有连接和事务。API 仍需要有限重试、连接池恢复与清楚的错误响应。

`pg_isready` 证明 PostgreSQL 能响应连接探测，不能证明业务迁移已完成或目标表存在。迁移可设计为单独的一次性服务，完成后再启动 API，但应先明确并发部署锁、失败处理和向后兼容性。把有破坏性的迁移放入每个 API 实例的启动路径，会让扩容变得危险。

```bash
docker compose -p wh-sandbox config --quiet
docker compose -p wh-sandbox up -d
docker compose -p wh-sandbox ps
docker compose -p wh-sandbox logs --tail 50 api
curl -i http://127.0.0.1:13100/api/health/ready
```

第一条验证语法，不输出可能包含秘密的完整展开配置。预期数据库先满足健康条件，API 再启动；最后应得到约定的就绪状态。完整 `config` 输出适合本地检查，但不能不经处理发到公共工单，因为变量替换后可能出现敏感值。

## 工程取舍与验收

Compose 的优势是文件直观、环境可重建、单机排障链路短；代价是宿主故障仍然影响全部服务，资源争抢和备份都需自己管理。`restart` 策略只会按规则重启进程，不能修复错误配置，更不能把失败重启循环当成可用性保障。

文件变更也有不同生效条件：修改环境变量需要重建相应容器，重启旧容器不保证读取新的声明；修改挂载文件能否即时生效取决于应用是否重新读取。验收时分别记录配置文件版本与实际进程行为，避免把“文件保存了”误当成“配置已经应用”。

练习时先创建任务，再只重建沙盒 API，确认任务仍在；随后停止自己创建的数据库服务，观察就绪接口失败及业务错误，再恢复数据库。验收记录包含展开配置检查结果、服务名解析方式、健康条件、数据保留证据和依赖恢复情况。还要写明删除卷会带来的后果；不要为了“清理干净”对不明项目执行带卷删除的命令。

官方参考：[Compose 应用模型](https://docs.docker.com/compose/intro/compose-application-model/)、[启动顺序](https://docs.docker.com/compose/how-tos/startup-order/)、[服务配置](https://docs.docker.com/reference/compose-file/services/)。
