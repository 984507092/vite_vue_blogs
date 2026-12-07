---
title: Monorepo
description: 从npm与pnpm依赖管理基础到仓库组织、workspace链接、包边界、任务图和发布，理解共享与隔离的实际成本。
track: engineering
stage: 05-Monorepo
order: 5
date: 2026-12-07
---

# Monorepo

先在独立临时目录掌握单项目依赖、版本与锁，再学习多个包放进同一仓库后的协作边界；npm和pnpm各有独立基础课，Workspace保留为后续进阶课。

1. [44a npm依赖管理](./44a-npm依赖管理.md)
2. [44b pnpm依赖管理](./44b-pnpm依赖管理.md)
3. [45 Monorepo是什么](./45-Monorepo是什么.md)
4. [46 pnpm Workspace](./46-pnpmWorkspace.md)
5. [47 包边界与依赖图](./47-包边界与依赖图.md)
6. [48 Nx任务图与缓存](./48-Nx任务图与缓存.md)
7. [49 Turborepo任务与缓存](./49-Turborepo任务与缓存.md)
8. [50 共享包版本与发布](./50-共享包版本与发布.md)

配套[工程化工作台](/learning/engineering-workspace.zip)有两个共享包和三个应用；Nx、Turbo是同一小任务的独立对照，主线运行不要求同时开启两套调度器。

[上一阶段](../04-测试与质量/index.md) · [总路线](../index.md) · [下一阶段](../06-构建优化/index.md)
