---
title: 测试与质量
description: 从ESLint、Prettier与提交钩子到Vitest、Playwright和CI自动构建，逐层验证代码与产物。
track: engineering
stage: 04-测试与质量
order: 4
date: 2026-12-07
---

# 测试与质量

前置是模块、包管理与基本构建。先用静态规则与格式检查建立快速反馈，再理解行为测试、浏览器测试和自动构建各自证明什么。本阶段有9个独立知识点。

1. [33 ESLint代码检查](./33-ESLint代码检查.md)
2. [34 Prettier代码格式化](./34-Prettier代码格式化.md)
3. [35 Husky提交钩子](./35-Husky提交钩子.md)
4. [41 Vitest运行与配置](./41-Vitest运行与配置.md)
5. [42 测试隔离与Mock](./42-测试隔离与Mock.md)
6. [43 覆盖率与质量](./43-覆盖率与质量.md)
7. [44 集成契约与验证层次](./44-集成契约与验证层次.md)
8. [44a Playwright浏览器测试](./44a-Playwright浏览器测试.md)
9. [44b CI/CD自动构建](./44b-CICD自动构建.md)

41–44课使用[工程化工作台](/learning/engineering-workspace.zip)中的固定pnpm依赖与已有测试，按README串行构建、单worker测试。新增的ESLint、Prettier、Husky、Playwright和CI课程各提供仓库外的隔离练习；现有ZIP未增加这些依赖，命令模板也不等于已经远端运行或部署。

学完应能解释规则、格式、提交事件、Mock、覆盖率、浏览器上下文与CI门禁的责任，主动触发错误并验证非零退出码，再根据明确产物与页面结果交付证据。

[总路线](../index.md) · [下一阶段](../05-Monorepo/index.md)
