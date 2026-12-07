---
title: SSR构建与请求渲染：服务器和浏览器两份入口
description: 使用真实Vue renderToString与Vite客户端产物，解释请求隔离、数据序列化与浏览器能力边界。
track: engineering
stage: 07-SSR与SSG
order: 58
date: 2026-12-04
sources:
  - https://vuejs.org/guide/scaling-up/ssr.html
  - https://vite.dev/guide/ssr.html
---

<MechanismDiagram id="engineering-render-times" title="SSR、SSG与水合：生成时点和接管边界" />

**读图：** 左列在每次请求中建立独立状态并渲染HTML，右列在构建时枚举路由和固定数据生成文件。两边最终都可能发送已有内容与相同初始状态，浏览器使用匹配客户端代码水合并绑定事件。箭头表示数据与产物路径，不表示SSR/SSG自动持久化交互，也不表示静态页没有客户端代码。

# SSR构建与请求渲染：服务器和浏览器两份入口

## 目标与前置

前置是模块、HTTP和客户端构建。目标是让服务器生成真实组件HTML，再让浏览器拿到与之匹配的客户端代码，说明“服务端渲染”不等于“客户端不需要JavaScript”。SSR描述HTML在服务器生成的方式，构建负责准备不同环境入口，运行服务在请求时取得数据并渲染；三者不要混成一个build命令的同义词。

本课使用[工作台](/learning/engineering-workspace.zip)的Vue3.5.47与server-renderer，Vite6.4.1构建浏览器入口。服务器直接运行受控ESM渲染函数，不宣传为通用SSR框架。它没有账号、路由缓存、流式渲染和生产错误页平台，教学范围是两种环境如何连接。

## 同一组件，不同执行能力

apps/render/src/app.js导出createPageApp，每次调用创建新的createSSRApp和局部ref。服务器不应共享当前用户状态到模块顶层，多个请求可能交错；每请求新实例是隔离基础。组件渲染阶段不能直接访问window、document或localStorage，因为Node没有这些浏览器对象，客户端挂载后再做相应副作用。

SSR HTML本身已经能显示标题与计数，客户端入口再把初始数据交给同一个组件工厂。服务器初始值和浏览器首轮输出需一致，否则水合可能修复DOM并警告。随机时间、不同语言环境和未序列化数据都可能让两边不匹配；不要靠隐藏警告当修复。

## 完整服务器渲染入口

以下是包内server.js的关键完整逻辑，渲染工厂在同目录app.js。serializeInitial转义小于号，防止JSON脚本节点被用户文本中的结束标签截断；组件HTML由Vue正常转义，而不是拼接不可信HTML。

```js
import { renderToString } from '@vue/server-renderer'
import { createPageApp } from './app.js'
export function serializeInitial(initial) {
  return JSON.stringify(initial).replace(/</g, '\\u003c')
}
export async function renderPage(initial, clientAsset) {
  const html = await renderToString(createPageApp(initial))
  return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><title>渲染实验</title></head><body><div id="app">${html}</div><script type="application/json" id="initial">${serializeInitial(initial)}</script><script type="module" src="${clientAsset}"></script></body></html>`
}
```

clientAsset来自受控构建manifest，不接受用户任意URL。转义初始JSON不等于允许任意HTML或脚本，使用v-html等入口需要另一套信任规则。不要把服务端秘密放进initial，因为它会发送给浏览器，application/json也不具有保密能力。

## 运行与预期

根目录冻结安装后`pnpm build`、`pnpm start`，访问http://127.0.0.1:3570/ssr。直接查看响应源应已有标题和计数，浏览器脚本加载后按钮可交互；后者需要实际浏览器验证，不能用字符串测试宣称已点过。客户端入口文件通过Vite manifest寻找，不硬编码某次哈希。

```js
import assert from 'node:assert/strict'
import { renderPage } from './apps/render/src/server.js'
const html = await renderPage({ title: '<unsafe>', count: 0, source: 'request' }, '/render/client.js')
assert.ok(html.includes('&lt;unsafe&gt;'))
assert.ok(html.includes('计数 0'))
assert.ok(html.includes('application/json'))
console.log('real component HTML and initial state are present')
```

这是完整根目录观察脚本，验证实际组件渲染和转义，不启动监听。它不能证明网络路由、客户端资源或水合完成；正式测试另外比较两次请求初始数据不同且不串线。范围明确让每项证据可交接。

## 故障与验收

SSR可能增加服务器CPU与依赖等待，用户体验收益取决于内容、缓存与网络；不是所有应用都需要SSR。构建通过但运行报document未定义，查环境专用模块；HTML显示但按钮不动，查客户端入口404、初始数据与水合。不要把任何失败都归为“SSR很复杂”后关闭严格检查。

练习给两个不同请求初始count，确认独立HTML，再输入结束script标签验证安全序列化。验收提交源HTML、客户端manifest、转义与隔离测试、浏览器交互记录，并说明未实现的生产能力。SSR是一个可验证的渲染策略，不是自动SEO、速度或安全保证。

[上一阶段](../06-构建优化/index.md) · [下一课](./59-SSG构建与数据时点.md) · [阶段目录](./index.md)
