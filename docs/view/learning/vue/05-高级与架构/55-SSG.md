---
title: "SSG：静态生成、内容更新与交付"
description: "区分构建期生成与请求时渲染，为内容站选择更新和动态能力。"
track: vue
stage: "05-高级与架构"
order: 55
date: 2026-12-04
sources:
  - https://vuejs.org/guide/scaling-up/ssr.html
  - https://vuejs.org/guide/scaling-up/tooling.html
---

# SSG：静态生成、内容更新与交付

<MechanismDiagram id="engineering-render-times" title="SSR、SSG与水合：生成时点和接管边界" />

**读图：** 左列在每次请求中建立独立状态并渲染HTML，右列在构建时枚举路由和固定数据生成文件。两边最终都可能发送已有内容与相同初始状态，浏览器使用匹配客户端代码水合并绑定事件。箭头表示数据与产物路径，不表示SSR/SSG自动持久化交互，也不表示静态页没有客户端代码。

## 目标与前置

区分构建期生成与请求时渲染，为内容站选择更新和动态能力。

前置：[54 SSR：服务端渲染、水合与请求隔离](54-SSR.md)；能读 JavaScript 对象、数组与函数。

## 构建时生成页面

SSG 在构建阶段根据已知路径和数据生成 HTML，部署为静态资源。文档、博客和稳定内容适合，响应快且运维简单；内容变更需要重新生成或增量机制。SSR 是请求时渲染，SPA 主要浏览器渲染，三者可以混合，不能把有 HTML 就都叫 SSR 服务。

构建需要路径清单、来源数据、模板和输出规则。slug 稳定，内部链接映射正确，图片和下载路径与 base 一致。数据错误应构建失败或明确警告，不生成半页成功内容。用户私人资料不应进入公共静态产物，构建机凭据也不能被模板直接输出。

静态页面仍可水合交互或使用岛屿等策略，动态 API 需要独立服务与权限。登录后个性内容不能仅靠静态 HTML 隐藏；公开产物可被任何人下载。搜索索引、站点地图和缓存随内容更新，删除敏感文件要传播到 CDN 与旧产物，不能只删源 Markdown。

## 可验证发布

站点构建成功后检查链接、资源、导航和真实页面。自动扫描能找断链，不能判断正文是否深入或代码能跟学。用户要求单点文件，就不能只生成很多短标题；内容组织与质量要另验收。旧 URL 迁移提供映射或重定向，未发布新内容可重组，但对外链接应尊重。

下面用真实 Vue SSR API 在临时目录生成两页，演示构建期输出。它不是完整 SSG 框架，没有路由解析、资产和水合；本站 VitePress 提供这些工程能力。把最小机制与完整工具边界说清楚，才能正确使用。

## 机制与设计

### 更新时点

SSG 产物对应某次数据快照，日期和来源版本要明确。频繁实时数据可客户端查询或 SSR，不要让旧静态页冒充实时状态。

### 公开边界

构建变量与文件可能进入公开输出，逐项控制。仅在导航不展示不等于文件不可访问，敏感内容不能放 public。

## 完整最小示例

临时生成两份 HTML，退出后自动清理。

保存在 examples/vue-workbench/lessons/lesson_55.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_55.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
const directory = await mkdtemp(join(tmpdir(), 'vue-ssg-'))
try {
  for (const slug of ['intro', 'tools']) { const body = await renderToString(createSSRApp({ render: () => h('main', [h('h1', slug)]) })); await writeFile(join(directory, slug + '.html'), '<!doctype html>' + body) }
  assert((await readFile(join(directory, 'intro.html'), 'utf8')).includes('<h1>intro</h1>'))
  console.log('2 static pages generated')
} finally { await rm(directory, { recursive: true }) }
```

### 输入与可观察结果

生成两页并断言内容，临时目录清理；不写用户资料。

路径由固定 slug 构造，真实内容 slug 要校验防路径越界。示例不包含资产和客户端接管，不冒充完整框架。

## 常见故障与边界

静态页当实时数据、秘密进产物、只构建不查链接、删除源后 CDN 仍留旧内容。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

加入非法 slug 拒绝和内部链接检查。为博客与账户页分别选择 SSG/SSR/CSR，说明更新频率、权限和部署理由。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/scaling-up/ssr.html)
- [官方参考 2](https://vuejs.org/guide/scaling-up/tooling.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[54 SSR：服务端渲染、水合与请求隔离](54-SSR.md)

下一课：[56 微前端：应用边界、挂载与隔离](56-微前端.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
