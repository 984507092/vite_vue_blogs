---
title: qiankun主子接入：真实UMD产物与容器
description: 从独立运行到宿主挂载完整走通，检查entry、CORS、导出、props和重复挂载状态。
track: engineering
stage: 08-微前端
order: 65
date: 2026-12-04
sources:
  - https://qiankun.umijs.org/guide/getting-started
  - https://qiankun.umijs.org/api#loadmicroappapp-configuration
  - https://webpack.js.org/configuration/output/#outputlibrary
---

<MechanismDiagram id="engineering-microfrontend-lifecycle" title="微前端：同文档生命周期与跨源消息分开" />

**读图：** 左列沿qiankun可信入口装载、挂载更新到卸载清理，右列沿跨源iframe建立窗口、验证消息再移除。props函数只用于同文档受控接口，postMessage则使用可克隆数据并检查origin、source与结构。两条路线不代表相同安全边界：同文档沙箱主要减少污染，不能执行任意不可信代码。

# qiankun主子接入：真实UMD产物与容器

## 目标与前置

前置是qiankun装载原理与构建输出。目标是从干净安装开始得到真正可挂载的子应用，而不是只列一份配置清单。宿主与子应用分别构建，宿主3570通过HTML入口加载3571/child/。子应用也可独立打开，两个模式共享领域规则但拥有各自页面生命周期。

根workspace锁定qiankun2.10.16、Webpack5.113.0、webpack-cli7.3.1与Vite6.4.1。工具选择为教学稳定UMD导出，不表示所有项目必须混合两种构建器。关键是输出协议符合装载器当前版本，不能把“用了最新版插件”替代真实导出和网络测试。

## 子应用的构建契约

apps/child/webpack.config.cjs定义UMD库名engineeringChild，globalObject使用window，关闭额外runtimeChunk与splitChunks，让小例子的入口只有一个脚本。完整配置在包中，输出位于子应用自己的dist，不覆盖宿主产物。

```js
const path = require('node:path')
module.exports = {
  mode: 'production', entry: './src/main.js',
  output: { path: path.resolve(__dirname, 'dist'), filename: 'child.js',
    library: { name: 'engineeringChild', type: 'umd' }, globalObject: 'window',
    publicPath: 'auto', clean: true },
  optimization: { splitChunks: false, runtimeChunk: false },
}
```

main.js导出bootstrap、mount、unmount、update。未处于qiankun环境时自行mount；被宿主加载时等待宿主调用，避免独立启动和受控挂载同时执行两次。生命周期实现从props.container内部找child-root，不直接document.querySelector抓到宿主或另一个子应用节点。

## 完整运行顺序

下载[工作台](/learning/engineering-workspace.zip)，在含根package.json的目录执行。构建串行，启动后占用两个环回端口，其他项目若占用应先识别进程，不批量结束全部Node。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm start
```

先打开3571/child/检查独立运行，再打开3570点击挂载。宿主等待mountPromise，状态显示已挂载，子应用按钮新增子任务；更新标题通过micro.update，卸载等待micro.unmount。界面有microBusy门闩防止重复并发操作，不让两次按钮点击同时创建同名实例。

## 一个完整HTTP资源观察

下面根脚本只验证资源，浏览器实际装载另做。它检查entry与脚本真实可读，CORS允许来源正确，不将成功HTML误认为生命周期已执行。

```js
import assert from 'node:assert/strict'
for (const path of ['/child/', '/child/child.js']) {
  const response = await fetch('http://127.0.0.1:3571' + path)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('access-control-allow-origin'), 'http://127.0.0.1:3570')
  const body = await response.text()
  assert.ok(body.length > 0)
  console.log(path, body.length)
}
```

预期两资源200且有正文。源代码映射不是必需运行资源，若生产公开需另审策略。entry跨来源下载的是可执行代码，应固定可信发布源，本例没有用户URL输入，也没有外网微应用市场。

## 错误与失败恢复

生命周期Promise应覆盖本次挂载所拥有的初始化，不能启动脱链任务后立即成功。若用户切走，旧任务稍后完成也可能写回错误容器，需要取消信号或实例版本判断。框架装载状态和业务就绪状态应分别说明，避免宿主显示已挂载却仍没有可用内容。

HTML能打开而宿主报生命周期缺失，查UMD导出和独立启动条件；容器缺失查props.container与HTML；加载404查资源base；跨源失败查实际请求头与CORS，而不是关闭浏览器安全。挂载失败后宿主显示错误并释放引用，真实产品还应设计重试次数、版本回滚与残留资源清理。

子应用更新只接受受控标题与状态回调，不直接写宿主DOM。重复挂载同一生命周期实例会被拒绝，卸载后可以重新挂载。测试用真实子逻辑验证DOM、计时器与hash监听释放，但不替代浏览器qiankun执行；两项证据都应记录。

练习改变子入口脚本路径制造失败，恢复并重试，再连续挂载卸载三次检查没有重复心跳和事件。验收交付锁、两应用产物、独立与受控模式、props更新和资源释放，明确没有生产鉴权、远程发布或兼容矩阵承诺。

[上一课](./64-qiankun原理.md) · [下一课](./66-JS沙箱与CSS隔离.md) · [阶段目录](./index.md)
