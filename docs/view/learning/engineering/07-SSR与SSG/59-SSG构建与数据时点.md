---
title: SSG构建与数据时点：生成文件和更新政策
description: 用真实组件在构建阶段输出静态HTML，解释路由枚举、数据快照、缓存与过期边界。
track: engineering
stage: 07-SSR与SSG
order: 59
date: 2026-12-04
sources:
  - https://vuejs.org/guide/scaling-up/ssr.html#ssr-vs-ssg
  - https://vite.dev/guide/build.html
---

<MechanismDiagram id="engineering-render-times" title="SSR、SSG与水合：生成时点和接管边界" />

**读图：** 左列在每次请求中建立独立状态并渲染HTML，右列在构建时枚举路由和固定数据生成文件。两边最终都可能发送已有内容与相同初始状态，浏览器使用匹配客户端代码水合并绑定事件。箭头表示数据与产物路径，不表示SSR/SSG自动持久化交互，也不表示静态页没有客户端代码。

# SSG构建与数据时点：生成文件和更新政策

## 目标与前置

前置是上一课SSR与产物manifest。目标是把同一个真实组件在构建时渲染成文件，说明数据何时确定和更新怎样进入用户页面。SSG将可枚举路由与数据转换成静态HTML，部署时可以由文件服务器直接读取。SSR则通常在请求时生成，二者可以共用组件，但完成时间和资源拥有者不同。

静态并不表示页面完全没有JavaScript。SSG HTML仍可附带客户端代码水合或局部交互，静态说的是初始文件生成方式。也不表示数据永远正确：价格、权限和用户状态可能在构建后变化，不能把个性化秘密打进公共文件。选择SSG需要明确内容时效和重新生成政策。

## 构建脚本的实际职责

工作台scripts/ssg.mjs在Vite客户端构建后读取manifest，取得实际资源路径，再枚举一条intro路由并调用renderPage。输出放apps/render/dist/ssg，不与宿主dist或子应用输出混写。文件名来自固定教学slug，不接受用户任意路径，避免路径遍历或覆盖项目文件。

```js
import fs from 'node:fs'
import path from 'node:path'
import { renderPage } from '../apps/render/src/server.js'
const manifest = JSON.parse(fs.readFileSync('apps/render/dist/.vite/manifest.json', 'utf8'))
const clientAsset = `/render/${manifest['src/client.js'].file}`
const pages = [{ slug: 'intro', title: '构建时的工程化页面', count: 0, source: '固定构建数据 v1' }]
fs.mkdirSync('apps/render/dist/ssg', { recursive: true })
for (const page of pages) {
  fs.writeFileSync(path.join('apps/render/dist/ssg', page.slug + '.html'), await renderPage(page, clientAsset))
}
```

这是包内完整生成脚本，放scripts中运行`node scripts/ssg.mjs`，前提客户端manifest已经生成。它真实执行Vue server-renderer，不是手写一个空HTML叫SSG。仍然只有一条固定路由，没有大型站点分页抓取、增量再生或内容CMS集成声明。

## 运行、比较与预期

下载[工作台](/learning/engineering-workspace.zip)，冻结安装后`pnpm build`、`pnpm start`，访问/ssg/intro.html，再比较/ssr。SSG响应来自已有文件，不会每次请求重跑生成；修改数据源后若不重新构建，旧文件仍是旧内容，这是预期时点，不是服务器缓存故障。

```js
import fs from 'node:fs'
import assert from 'node:assert/strict'
const html = fs.readFileSync('apps/render/dist/ssg/intro.html', 'utf8')
assert.ok(html.includes('固定构建数据 v1'))
assert.ok(html.includes('计数 0'))
const initial = html.match(/<script type="application\/json" id="initial">([\s\S]*?)<\/script>/)[1]
assert.equal(JSON.parse(initial).count, 0)
console.log('generated HTML and hydration snapshot describe the same data')
```

完整根脚本检查文件与初始数据一致。浏览器按钮交互是后续水合证据，不能因为HTML含script标签就算已成功运行。部署时还要保证同一次构建HTML和哈希资源一起发布，旧页面引用的文件应保留适当时间，不能先删资源再更新所有入口。

## 缓存与内容更新

构建失败不能留下半新半旧静态目录继续当完整发布。应先生成到受控产物位置，核对页面和资源，再由部署阶段整体切换；本机示例只演示生成，不声称已有原子CDN发布。资源清单和内容版本一起记录，才能追溯用户看到哪次快照。

内容版本应进入构建输入或缓存键，否则修改内容后仍可能命中旧生成结果。公开静态页适合缓存，个性化数据不应混在共享缓存中。更新频率高且路由不可枚举时，纯SSG可能不合适；可按路由混合SSR、客户端请求或受控再生，不需要对整个应用只选一个标签。

大量路由会增加构建时间和资源，生成失败要区分关键页面与可重试来源。网络数据必须有超时和固定快照，不能构建时任意漂移又宣称可复现。当前例子无外网，保证教学输入稳定，真实内容系统需要额外版本记录。

练习修改source文本但先不运行生成，证明文件不变；重建后检查变化，再模拟客户端资源路径缺失，定位是部署而非渲染问题。验收包含生成命令、数据时点、文件内容、资源映射与更新政策，能解释静态生成和动态交互不矛盾。

[上一课](./58-SSR构建与请求渲染.md) · [下一课](./60-水合与同构边界.md) · [阶段目录](./index.md)
