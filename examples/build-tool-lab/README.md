# 构建工具机制实验室

固定 Node.js 24.18.0 作为实际验证环境，所有依赖只安装到本目录，不修改博客主站。首次 `npm ci --ignore-scripts --no-audit --no-fund` 需要网络或完整 npm 缓存，后续构建离线运行，不需要 API key。

若本地镜像尚未同步锁定版本，可为本次安装增加 `--registry=https://registry.npmjs.org`；不修改全局 registry。原生工具依赖平台可选包，安装退出零后仍要实际构建。缺失时先核对适用平台包并重试 include=optional，保留锁文件和失败证据，不把编译环境错误误归因到源码。

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm test
npm run inspect
npm run dev
```

构建器按 webpack、vite、rollup、rspack、esbuild、rolldown、farm 依次运行，避免同时占用内存。可单独执行 `npm run build:工具名`。开发服务只监听本机 3510，页面应显示 build-tool-lab: 6，点击按钮后显示异步模块已加载。停止服务用 Ctrl+C。

除 Vite 构建 HTML/CSS 浏览器入口外，其他构建使用同一个纯 JavaScript library 入口，实际导入产物应得到 result 6。Webpack/Rspack 还运行真实文本 Loader 与报告 Plugin。测试同时验证 AST、Babel/SWC/Oxc 转换、PostCSS/Lightning CSS、Source Map、类型擦除边界以及开发中间件。各工具输出内容、压缩选项与目标环境不完全相同，本实验不据此宣称速度排名或产物等价。

Turbopack 随 Next.js 项目使用，不装成可替换本例打包器。此包只验证列出的工具与配置，不把文档阅读或命令存在称为运行通过。课程作者检查脚本需要仓库 Markdown，独立下载读者只需运行项目命令。

SWC 转换明确使用官方 `@swc/wasm@1.16.22`。同版原生 core 首次加载在本机被其缓存祖先 ACL 校验拒绝（ERR_SWC_NATIVE_CACHE）；临时模式也未通过。没有修改系统 ACL 或禁用校验，不声称原生路径成功，测试验证的是 Wasm 转换。Rspack 首次安装也曾缺可选平台包，重新安装 include=optional 后真实构建通过。

`npm run typecheck:negative` 专门检查 fixtures/invalid.ts，预期诊断 TS2322 并退出非零。默认 npm test 在内部断言这一失败，整组测试应退出零。它不是正常应用的 typecheck 成功入口。本包独立固定 TypeScript 7.0.2，其他 TypeScript 课程的 5.9.3 复现基线与主站依赖不受影响。

作者在仓库运行 `npm run check:lessons`，会占用临时开发端口 3510，逐块执行前三阶段的完整 JS 实验并在结束关闭服务；运行前停止手工 dev。多文件模块示例由默认测试真实创建与执行，HMR接受代码在Vite开发入口中执行。独立下载包不含Markdown，无需运行作者脚本。

2026-12-04 实际验证：Webpack、Vite、Rollup、Rspack、esbuild、Rolldown、Farm 七种构建依次退出零；默认 13 项测试通过；27 段正文 JS 独立执行通过，其中 3 段采用 CommonJS 模式。SWC 为官方 Wasm 路径，Oxc 为原生路径。测试含真实 HTTP 开发中间件、虚拟模块及 CSS 响应，但不把它写成浏览器 HMR 状态保留验收。Turbopack 未在本包运行，需在锁定 Next 项目单独验证。
