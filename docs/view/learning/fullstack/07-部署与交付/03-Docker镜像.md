---
title: Docker 镜像
description: 用分层与多阶段构建理解可复现交付，区分镜像、容器和虚拟机。
track: fullstack
stage: 07-部署与交付
order: 3
date: 2026-12-07
sources:
  - https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/
  - https://docs.docker.com/build/building/multi-stage/
  - https://docs.docker.com/build/building/best-practices/
---

# Docker 镜像

<MechanismDiagram id="ops-image-container-lifecycle" title="镜像与容器：不可变产物和可变运行实例分开" />

**读图：** 左列把受控构建上下文和锁定依赖生成镜像，再以具体身份、配置和挂载创建运行实例。右列区分实例主进程、健康就绪与停止后的资源；重启一般保留该容器可写层，重建则创建新实例，不能把临时层当持久数据承诺。箭头是产物到运行的关系，标签文字不证明当前代码版本，需镜像身份和业务探测。

目标是把 WorkspaceHub API 打包成可以追溯的交付产物，并解释“我这里能跑”为何不能代替构建证据。前置是会使用 Node.js 包管理器，理解依赖锁文件和 TypeScript 编译。下面约定独立 `api` 教学目录有 `package-lock.json`、`npm run build`，入口为 `dist/server.js`；它不是对当前仓库脚本的断言。

## 镜像不是正在运行的机器

镜像包含只读文件系统层及启动配置。容器由镜像创建，在运行时获得进程、网络与可写层。Linux 容器共享所在 Linux 宿主的内核，靠命名空间隔离视图，靠 cgroups 等机制约束资源；它不为每个容器启动一套独立内核。在 Windows 或 macOS 上运行 Linux 容器时，通常由背后的 Linux 虚拟机提供这个内核。隔离机制有边界，因此不能把容器当作天然安全的虚拟机。

同一镜像可以创建很多容器，删除容器通常不会删除镜像；容器可写层也不应该成为数据库备份方案。镜像标签如 `lesson` 可以重新指向不同内容，摘要才标识具体内容。发布记录应同时保存人可读版本与 `sha256` 摘要。

## 让构建过程留下确定输入

以下 Dockerfile 只展示一个无原生依赖差异的缩小 API。Node 24 是本课程示例版本，项目应明确维护自己的支持版本；生产还应固定基础镜像摘要并建立更新流程。

```dockerfile
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build
RUN npm prune --omit=dev

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
```

先复制依赖清单，使只改业务代码时可以复用依赖安装缓存；多阶段构建把编译工具留在构建阶段，运行镜像只带需要的文件。`npm ci` 根据锁文件安装，并对清单不一致报错。原生模块、运行时生成的客户端、静态模板或证书需要另外核对，不能机械复制这份例子后假定完整。

```text
# .dockerignore
node_modules
.git
.env*
sandbox-secrets
coverage
```

忽略文件防止无关内容进入构建上下文。构建期秘密不能靠 `ARG` 或复制后删除来保护，因为它们可能留在层、缓存或记录里；需要时使用专门的构建 secret 机制。

## 如何知道产物正确

在自己的教学目录执行 `docker build -t workspacehub-api:lesson .`，再查看 `docker image inspect workspacehub-api:lesson` 和 `docker history workspacehub-api:lesson`。预期能识别入口、非 root 用户和层构成。`EXPOSE` 只是镜像元数据，不会自动把端口发布给宿主。

镜像更小通常减少传输时间与攻击面，但极简镜像可能缺少排障工具、时区或运行所需库。应通过外部调试工具与完善遥测补足，而不是把所有工具塞入业务镜像。跨 CPU 架构还需要相应构建与验证，不能认为一份 x86 产物必然能在 ARM 节点运行。

## 练习与验收

为缩小 API 构建一次镜像，记录提交号、基础版本、镜像 ID 和摘要，再只修改业务返回值重建，观察哪些层复用。启动临时容器请求版本接口，证明实际运行值来自新镜像。验收还要检查镜像内没有 `.env`、无构建工具依赖、普通用户能读应用文件，并说明运行镜像不会自动携带数据库。本文提供实验步骤，不代表已在你的 Docker 环境执行过。

官方参考：[容器基础](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/)、[多阶段构建](https://docs.docker.com/build/building/multi-stage/)、[构建最佳实践](https://docs.docker.com/build/building/best-practices/)。

[继续学习 Kubernetes 的控制与运行边界](../12-专题说明/运维与架构/03-Kubernetes控制平面.md)
