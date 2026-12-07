---
title: SSR与SSG
description: 在真实Vue服务器渲染与客户端构建中区分请求时生成、构建时生成和水合。
track: engineering
stage: 07-SSR与SSG
order: 7
date: 2026-12-04
---

# SSR与SSG

本阶段不重复Next.js框架课程，而是用小型Vue渲染器观察通用构建边界。

1. [58 SSR构建与请求渲染](./58-SSR构建与请求渲染.md)
2. [59 SSG构建与数据时点](./59-SSG构建与数据时点.md)
3. [60 水合与同构边界](./60-水合与同构边界.md)

工作台`pnpm build`生成客户端入口与静态页，`pnpm start`后3570的/ssr按请求渲染，/ssg/intro.html读取构建产物。

[上一阶段](../06-构建优化/index.md) · [总路线](../index.md) · [下一阶段](../08-微前端/index.md)
