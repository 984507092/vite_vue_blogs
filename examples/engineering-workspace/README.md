# 工程化工作台

真实 pnpm workspace：contracts 协议包、domain 规则包、Vite host、Webpack UMD qiankun child、Vue SSR/SSG render。对应工程化后半 31 个独立知识点（41–70，另含52b代码分割原理），不依赖博客运行环境。

## 固定环境与从零运行

Node 24.18.0，pnpm 12.11.2，TypeScript 5.9.3、Vite 6.4.1、Vitest/coverage-v8 3.2.4、Vue/server-renderer 3.5.47、Webpack 5.113.0/CLI 7.3.1、qiankun 2.10.16、Nx 24.1.1、Turbo 2.11.13。完整 pnpm-lock.yaml 保留依赖与包管理器部分，使用官方 npm 注册表；首次平台二进制下载可能较慢。

```sh
pnpm install --frozen-lockfile
pnpm check:boundaries
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm build
pnpm analyze
pnpm start
```

安装脚本批准只针对 allowBuilds 中明确工具。主站依赖不需要修改。测试单 worker、构建串行，在资源有限机器上不要与其他大型框架 build 同时跑。

host 为 http://127.0.0.1:3570/，child 为 http://127.0.0.1:3571/child/，两个进程服务由同一脚本拥有。启动命令持续监听，结束 Ctrl+C；端口冲突会失败，不会打印假成功。没有 API key、账号、数据库或公网请求。跨端口 iframe 的消息来源固定为这两个地址，更换端口需同时更新协议来源配置。

## 真实功能与文件

- packages/contracts：四字段消息运行解析，限制来源之后再验证 channel/version/type/text。
- packages/domain：任务新增、完成、快照隔离，公开入口和类型声明；register 副作用保留，未消费导出标记由真实产物验证删除。
- apps/host：任务与动态报告、loadMicroApp 挂载/更新/卸载、iframe ready/status 和精确 origin/source 校验。
- apps/child：真实 UMD 生命周期；拥有 DOM、Interval、hash 与点击监听，unmount 显式释放，可重新挂载。
- apps/render：真实 Vue renderToString、初始数据转义、客户端水合；/ssr 请求时渲染，/ssg/intro.html 构建时生成。
- scripts：边界检查、SSG、manifest/gzip 分析、产物预算、内容指纹缓存和本机双端口服务。

## 实际验证记录（2026-12-04）

- pnpm typecheck 通过；Vitest 单 worker 6 文件 11 测试通过，含消息拒绝、任务状态、生命周期资源和真实 Vue 水合复用 DOM/点击。
- 共享 domain/contracts 的 V8 覆盖语句、分支、函数、行均100%。这只覆盖指定共享包，不能代表所有页面、浏览器或生产质量。
- Vite host、Webpack UMD child、Vue client 与 SSG 串行构建通过；host 原始 JS 140348 bytes，预算700000，未消费标记删除、必要注册保留、动态chunk存在。
- 根 check:boundaries 通过；Nx domain:verify 第一次0/1缓存，第二次1/1；Turbo真实contracts/domain任务第一次0/2，第二次2/2，远程缓存关闭。
- HTTP实际检查宿主、子HTML、子脚本、iframe、SSR、SSG六资源均200。SSR/SSG正文已有计数零；这不替代浏览器事件验收。
- root 浏览器实际检查：新增任务/完成与动态报告；qiankun挂载、子任务、标题update、卸载DOM消失、重挂状态与心跳从零开始；iframe ready→set-title→status→移除；SSR/SSG按钮均0→1，error日志为空。根页面切换前主动卸载/移除。浏览器观察不证明全部timer归零，受控timer集合归零来自生命周期单测。
- 此后报告加载增加了受控失败文案与可重试，host重建通过；该失败路径没有伪称浏览器断网实测，成功路径复核由root交付记录补充。

本工作台不实现持久化、生产发布、用户认证、跨租户权限、可靠消息、远程缓存或多团队治理。qiankun同文档沙箱主要减少污染，不允许执行任意不可信代码；iframe使用跨源浏览器边界但仍需权限与协议校验。

## 可重复缓存与本地归档

```powershell
$env:NX_DAEMON = 'false'
pnpm nx:check
pnpm nx:check
Remove-Item Env:NX_DAEMON
pnpm turbo:check
pnpm turbo:check
pnpm cache:task
pnpm cache:task
```

命中是复用结果，不计为重新执行的测试。Nx与Turbo是独立机制对照，日常主线不需叠两套调度器。发布课仅本地pack，未执行注册表publish；仓库源包由课程交付方统一打包。

不要打包 node_modules、dist、coverage、.nx、.turbo、.cache、真实.env与运行状态。生成目录从命令重建，package.json、pnpm-workspace.yaml、完整锁、各应用源码和配置须齐。服务是本机教学服务器，不声明有生产级安全、性能或跨平台信号验收。
