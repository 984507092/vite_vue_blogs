---
title: 完整workspace练习：共享包、微应用与渲染
description: 从冻结安装到实际交互完整运行工程化工作台，连接测试、构建、缓存和应用生命周期。
track: engineering
stage: 08-微前端
order: 69
date: 2026-12-04
sources:
  - https://pnpm.io/workspaces
  - https://qiankun.umijs.org/guide/getting-started
  - https://vuejs.org/guide/scaling-up/ssr.html
---

<MechanismDiagram id="engineering-microfrontend-lifecycle" title="微前端：同文档生命周期与跨源消息分开" />

**读图：** 左列沿qiankun可信入口装载、挂载更新到卸载清理，右列沿跨源iframe建立窗口、验证消息再移除。props函数只用于同文档受控接口，postMessage则使用可克隆数据并检查origin、source与结构。两条路线不代表相同安全边界：同文档沙箱主要减少污染，不能执行任意不可信代码。

# 完整workspace练习：共享包、微应用与渲染

## 项目目标与边界

前置是前面五个阶段的机制。目标是从一个下载包重建完整小系统，而不是把几十个互不相关命令当项目。工作台由contracts、domain共享包与host、child、render三个应用组成，根私有包组织验证。它实现任务新增完成、动态报告、qiankun挂载更新卸载、iframe消息、SSR与SSG水合；没有账号、持久化、生产发布或微前端治理后台。

每个功能都连接课程概念。任务规则由共享domain实际消费，消息通过contracts运行解析；宿主Vite产物有动态chunk；子应用Webpack输出真实UMD生命周期；Vue服务器渲染和客户端构建共享组件。Nx/Turbo只对同一验证任务做独立缓存对照，不要求线上同时运行两个调度系统。

## 从零运行

下载[工程化工作台](/learning/engineering-workspace.zip)，解压进入根package.json目录。Node24、pnpm12.11.2，固定工具版本在manifest与锁中，不安装到博客主站。首次安装可能下载平台二进制，需要网络或完整缓存；不要把空node_modules复制到包内伪装免安装。

```sh
node --version
pnpm --version
pnpm install --frozen-lockfile
pnpm check:boundaries
pnpm typecheck
pnpm test
pnpm build
pnpm start
```

构建串行生成宿主、子应用、渲染客户端和静态页，最后执行预算。start监听127.0.0.1:3570与3571，命令持续运行是服务预期，结束用Ctrl+C。端口冲突先确认所属进程或停止自己的旧服务，不批量结束所有Node。失败命令应停下来定位，不继续浏览旧dist当成功。

## 按真实用户路径练习

宿主新增一项并切完成，点击报告应显示当前总数与完成数；再次更改状态再报告，不应使用第一次快照。挂载子应用，点击子任务按钮、改标题更新，再卸载和重挂；子应用不应重复计时或保留旧DOM。iframe加载后等待ready，发送标题收到status，移除后监听释放。

SSR与SSG页面初始源HTML都有计数零，浏览器加载客户端后可点击增加。刷新重置是内存教学状态，没有后端保存。SSR每请求生成，SSG读构建文件；当前数据简单固定，不把路径区别夸张成已经验证大型动态内容系统。

## 完整自动观察

下面根脚本在服务运行时验证主要资源与SSR初始内容。它不是点击浏览器，但能发现地址、静态输出和响应类型问题。

```js
import assert from 'node:assert/strict'
const urls = ['http://127.0.0.1:3570/', 'http://127.0.0.1:3571/child/',
  'http://127.0.0.1:3571/iframe.html', 'http://127.0.0.1:3570/ssr',
  'http://127.0.0.1:3570/ssg/intro.html']
for (const url of urls) {
  const response = await fetch(url)
  assert.equal(response.status, 200)
  const html = await response.text()
  if (url.includes('/ssr') || url.includes('/ssg/')) assert.ok(html.includes('计数 0'))
  console.log(url, html.length)
}
```

预期五入口200，渲染页有实际内容。完整Vitest还验证状态隔离、协议拒绝、生命周期释放与真实Vue水合DOM复用和点击；这些检查不包括真实浏览器网络沙箱，页面验收应独立记录。不可把重复运行次数累加成更多不同测试能力。

## 故障练习与交接

输入空标题应受控拒绝，伪造消息来源不改UI，子资源路径错应有挂载失败状态，卸载后不再增长心跳。故障练习只在副本修改，恢复后重新build与测试；不要将故意错误产物交给下一位学习者。缓存命中也要说明，不能拿旧日志当本次实际执行。

练习新增一个只读统计函数，走公共exports、类型声明、测试和宿主消费，再比较manifest变化。验收提交从安装到页面的完整记录、资源拥有清单与当前限制，能让另一人在干净目录照命令重建。项目的完成是机制形成闭环，不是目录里出现很多框架名字。

[上一课](./68-方案对比.md) · [下一课](./70-验收与交付.md) · [阶段目录](./index.md)
