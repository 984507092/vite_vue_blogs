---
title: 前端工程化：从模块原理到构建与微前端
description: 模块、AST、构建与编译器、测试、Monorepo、优化、SSR/SSG 和微前端的独立知识点课程。
---

# 前端工程化：从模块原理到构建与微前端

当前路线有 **63 个独立知识点、8 个阶段**。每课独立成文，先解释输入怎样变成输出、哪些状态被缓存、错误在哪一层发生，再运行对应实验。阶段和总目录不计入知识点数量。

前置是 [JavaScript](../javascript/index.md)、[TypeScript](../typescript/index.md)、[Node.js](../node/index.md)，并能运行一种前端框架。可以按阶段逐步学习；已有工具经验时，先看模块图、AST、转换、分块和缓存原理，再对照具体工具实现。

## 学习目标与顺序

1. **模块与编译原理**：区分 ESM/CommonJS、解析、链接与执行，理解依赖图、AST、Loader、Plugin 和 Source Map。
2. **构建工具**：Webpack、Vite、Rollup 建立基础，再比较 Rspack、esbuild、Turbopack、Rolldown 和 Farm 的职责与边界。
3. **编译与样式**：学习 Babel、SWC、Oxc 的语法处理，PostCSS、Lightning CSS 的样式转换，以及类型检查与代码生成的区别。
4. **测试与质量**：用 Vitest 验证行为，区分隔离、Mock、覆盖率、集成契约和真实浏览器证据。
5. **Monorepo**：用 pnpm Workspace 组织包，再理解 Nx/Turborepo 的任务图、输入、输出、缓存和发布。
6. **构建优化**：用产物解释 Tree Shaking、sideEffects、动态导入、Chunk、缓存和性能预算，观察变化前后。
7. **SSR/SSG**：区分构建时、请求时与浏览器恢复执行，解释双端构建和水合边界。
8. **微前端**：比较 iframe 与 qiankun，完成加载、通信、路由、卸载、隔离与真实多包应用。

Turbopack 随 [Next.js 路线](../nextjs/index.md) 的真实应用实践，不把它描述成任意项目可直接替换的独立打包命令。各实验分别固定依赖；构建工具实验室与微前端 workspace 的 Vite 版本不同，需按各自 lock 和正文分析，不能混用缓存默认行为。

## 配套实验项目

- [构建工具实验室](/learning/build-tool-lab.zip)：同一库入口的多构建器、真实 Loader/Plugin、AST、编译器与 CSS 转换，另有浏览器开发入口。按 README 串行构建。
- [工程化 Workspace 与微前端](/learning/engineering-workspace.zip)：真实 pnpm 多包、Vitest、包边界、Nx/Turbo、构建分析、iframe、qiankun 和 Vue SSR/SSG。
- [Next.js 知识笔记](/learning/nextjs-lab.zip)：在框架真实构建中对照 Turbopack、服务端组件、请求路由、缓存与授权。

解压后进入含 package.json 的对应根目录，先读 README，再使用该包的锁文件安装。示例不共用博客主站依赖。命令存在不代表已经运行；实际执行与未覆盖范围以各包验收说明和本站验收记录为准。

## 逐阶段知识点

### 模块与编译原理 · 8 课

[阶段目录](/view/learning/engineering/01-%E6%A8%A1%E5%9D%97%E4%B8%8E%E7%BC%96%E8%AF%91%E5%8E%9F%E7%90%86/index.md)

- [ESM模块：静态结构与实时绑定](/view/learning/engineering/01-%E6%A8%A1%E5%9D%97%E4%B8%8E%E7%BC%96%E8%AF%91%E5%8E%9F%E7%90%86/01-ESM%E6%A8%A1%E5%9D%97.md)
- [CommonJS模块：执行与导出对象](/view/learning/engineering/01-%E6%A8%A1%E5%9D%97%E4%B8%8E%E7%BC%96%E8%AF%91%E5%8E%9F%E7%90%86/02-CommonJS%E6%A8%A1%E5%9D%97.md)
- [模块依赖图：入口、边与失效传播](/view/learning/engineering/01-%E6%A8%A1%E5%9D%97%E4%B8%8E%E7%BC%96%E8%AF%91%E5%8E%9F%E7%90%86/03-%E6%A8%A1%E5%9D%97%E4%BE%9D%E8%B5%96%E5%9B%BE.md)
- [AST：从文本语法到可变换结构](/view/learning/engineering/01-%E6%A8%A1%E5%9D%97%E4%B8%8E%E7%BC%96%E8%AF%91%E5%8E%9F%E7%90%86/04-AST%E6%8A%BD%E8%B1%A1%E8%AF%AD%E6%B3%95%E6%A0%91.md)
- [SourceMap：转换产物如何定位源码](/view/learning/engineering/01-%E6%A8%A1%E5%9D%97%E4%B8%8E%E7%BC%96%E8%AF%91%E5%8E%9F%E7%90%86/05-SourceMap%E6%BA%90%E7%A0%81%E6%98%A0%E5%B0%84.md)
- [Loader机制：模块内容怎样进入编译链](/view/learning/engineering/01-%E6%A8%A1%E5%9D%97%E4%B8%8E%E7%BC%96%E8%AF%91%E5%8E%9F%E7%90%86/06-Loader%E6%9C%BA%E5%88%B6.md)
- [Plugin机制：构建生命周期与产物扩展](/view/learning/engineering/01-%E6%A8%A1%E5%9D%97%E4%B8%8E%E7%BC%96%E8%AF%91%E5%8E%9F%E7%90%86/07-Plugin%E6%9C%BA%E5%88%B6.md)
- [模块解析与package exports](/view/learning/engineering/01-%E6%A8%A1%E5%9D%97%E4%B8%8E%E7%BC%96%E8%AF%91%E5%8E%9F%E7%90%86/08-%E6%A8%A1%E5%9D%97%E8%A7%A3%E6%9E%90%E4%B8%8Epackage-exports.md)

### 构建工具 · 14 课

[阶段目录](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/index.md)

- [Webpack编译链：从入口到产物](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/09-Webpack%E7%BC%96%E8%AF%91%E9%93%BE.md)
- [Webpack最小项目：入口、规则与输出契约](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/10-Webpack%E6%9C%80%E5%B0%8F%E9%A1%B9%E7%9B%AE.md)
- [Vite开发与生产：按需模块和Rolldown构建](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/11-Vite%E5%BC%80%E5%8F%91%E7%94%9F%E4%BA%A7%E6%9C%BA%E5%88%B6.md)
- [Vite配置与插件：虚拟模块及开发接入](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/12-Vite%E9%85%8D%E7%BD%AE%E4%B8%8E%E6%8F%92%E4%BB%B6.md)
- [HMR：模块失效、接受边界与清理](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/13-HMR%E7%83%AD%E6%A8%A1%E5%9D%97%E6%9B%BF%E6%8D%A2.md)
- [Rollup：模块图、插件与库输出](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/14-Rollup%E6%9C%BA%E5%88%B6%E4%B8%8E%E9%A1%B9%E7%9B%AE.md)
- [Rspack：兼容接口与Rust构建核心](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/15-Rspack.md)
- [esbuild：快速构建与转换边界](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/16-esbuild.md)
- [Turbopack：Next.js中的增量构建器](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/17-Turbopack.md)
- [Rolldown：Rust模块构建与Rollup风格接口](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/18-Rolldown.md)
- [Farm：构建核心、模块资源与框架接入](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/19-Farm.md)
- [开发服务器与中间件：请求如何进入模块服务](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/20-%E5%BC%80%E5%8F%91%E6%9C%8D%E5%8A%A1%E5%99%A8%E4%B8%8E%E4%B8%AD%E9%97%B4%E4%BB%B6.md)
- [依赖预构建与去重：开发模块边界](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/21-%E4%BE%9D%E8%B5%96%E9%A2%84%E6%9E%84%E5%BB%BA%E4%B8%8E%E5%8E%BB%E9%87%8D.md)
- [构建器选型：按目标、生态与证据比较](/view/learning/engineering/02-%E6%9E%84%E5%BB%BA%E5%B7%A5%E5%85%B7/22-%E6%9E%84%E5%BB%BA%E5%99%A8%E9%80%89%E5%9E%8B.md)

### 编译与样式 · 10 课

[阶段目录](/view/learning/engineering/03-%E7%BC%96%E8%AF%91%E4%B8%8E%E6%A0%B7%E5%BC%8F/index.md)

- [Babel解析、转换与生成](/view/learning/engineering/03-%E7%BC%96%E8%AF%91%E4%B8%8E%E6%A0%B7%E5%BC%8F/23-Babel%E8%A7%A3%E6%9E%90%E8%BD%AC%E6%8D%A2%E7%94%9F%E6%88%90.md)
- [Babel插件：精确匹配与语义边界](/view/learning/engineering/03-%E7%BC%96%E8%AF%91%E4%B8%8E%E6%A0%B7%E5%BC%8F/24-Babel%E6%8F%92%E4%BB%B6.md)
- [SWC：解析转换与原生编译边界](/view/learning/engineering/03-%E7%BC%96%E8%AF%91%E4%B8%8E%E6%A0%B7%E5%BC%8F/25-SWC.md)
- [Oxc：解析、语义工具与转换](/view/learning/engineering/03-%E7%BC%96%E8%AF%91%E4%B8%8E%E6%A0%B7%E5%BC%8F/26-Oxc.md)
- [PostCSS：CSS语法树与插件流水线](/view/learning/engineering/03-%E7%BC%96%E8%AF%91%E4%B8%8E%E6%A0%B7%E5%BC%8F/27-PostCSS.md)
- [Lightning CSS：语法、目标转换与压缩](/view/learning/engineering/03-%E7%BC%96%E8%AF%91%E4%B8%8E%E6%A0%B7%E5%BC%8F/28-LightningCSS.md)
- [CSS处理链：预处理、模块化、资源与输出](/view/learning/engineering/03-%E7%BC%96%E8%AF%91%E4%B8%8E%E6%A0%B7%E5%BC%8F/29-CSS%E5%A4%84%E7%90%86%E9%93%BE.md)
- [TypeScript编译边界：擦除、检查与运行](/view/learning/engineering/03-%E7%BC%96%E8%AF%91%E4%B8%8E%E6%A0%B7%E5%BC%8F/30-TypeScript%E7%BC%96%E8%AF%91%E8%BE%B9%E7%95%8C.md)
- [JSX编译边界：语法变换与运行时调用](/view/learning/engineering/03-%E7%BC%96%E8%AF%91%E4%B8%8E%E6%A0%B7%E5%BC%8F/31-JSX%E7%BC%96%E8%AF%91%E8%BE%B9%E7%95%8C.md)
- [环境变量与构建替换：值何时进入产物](/view/learning/engineering/03-%E7%BC%96%E8%AF%91%E4%B8%8E%E6%A0%B7%E5%BC%8F/32-%E7%8E%AF%E5%A2%83%E5%8F%98%E9%87%8F%E4%B8%8E%E6%9E%84%E5%BB%BA%E6%9B%BF%E6%8D%A2.md)

### 测试与质量 · 4 课

[阶段目录](/view/learning/engineering/04-%E6%B5%8B%E8%AF%95%E4%B8%8E%E8%B4%A8%E9%87%8F/index.md)

- [Vitest运行与配置：测试进程、环境与确定性](/view/learning/engineering/04-%E6%B5%8B%E8%AF%95%E4%B8%8E%E8%B4%A8%E9%87%8F/41-Vitest%E8%BF%90%E8%A1%8C%E4%B8%8E%E9%85%8D%E7%BD%AE.md)
- [测试隔离与Mock：替身、时钟与资源归属](/view/learning/engineering/04-%E6%B5%8B%E8%AF%95%E4%B8%8E%E8%B4%A8%E9%87%8F/42-%E6%B5%8B%E8%AF%95%E9%9A%94%E7%A6%BB%E4%B8%8EMock.md)
- [覆盖率与质量：执行过不等于判断正确](/view/learning/engineering/04-%E6%B5%8B%E8%AF%95%E4%B8%8E%E8%B4%A8%E9%87%8F/43-%E8%A6%86%E7%9B%96%E7%8E%87%E4%B8%8E%E8%B4%A8%E9%87%8F.md)
- [集成契约与验证层次：包、产物和浏览器](/view/learning/engineering/04-%E6%B5%8B%E8%AF%95%E4%B8%8E%E8%B4%A8%E9%87%8F/44-%E9%9B%86%E6%88%90%E5%A5%91%E7%BA%A6%E4%B8%8E%E9%AA%8C%E8%AF%81%E5%B1%82%E6%AC%A1.md)

### Monorepo · 6 课

[阶段目录](/view/learning/engineering/05-Monorepo/index.md)

- [Monorepo是什么：一个仓库与多个交付边界](/view/learning/engineering/05-Monorepo/45-Monorepo%E6%98%AF%E4%BB%80%E4%B9%88.md)
- [pnpm Workspace：本地协议、锁与筛选执行](/view/learning/engineering/05-Monorepo/46-pnpmWorkspace.md)
- [包边界与依赖图：声明、公共入口和变化方向](/view/learning/engineering/05-Monorepo/47-%E5%8C%85%E8%BE%B9%E7%95%8C%E4%B8%8E%E4%BE%9D%E8%B5%96%E5%9B%BE.md)
- [Nx任务图与缓存：显式输入、输出和本地复用](/view/learning/engineering/05-Monorepo/48-Nx%E4%BB%BB%E5%8A%A1%E5%9B%BE%E4%B8%8E%E7%BC%93%E5%AD%98.md)
- [Turborepo任务与缓存：包图上的脚本调度](/view/learning/engineering/05-Monorepo/49-Turborepo%E4%BB%BB%E5%8A%A1%E4%B8%8E%E7%BC%93%E5%AD%98.md)
- [共享包版本与发布：公共契约和可复现归档](/view/learning/engineering/05-Monorepo/50-%E5%85%B1%E4%BA%AB%E5%8C%85%E7%89%88%E6%9C%AC%E4%B8%8E%E5%8F%91%E5%B8%83.md)

### 构建优化 · 8 课

[阶段目录](/view/learning/engineering/06-%E6%9E%84%E5%BB%BA%E4%BC%98%E5%8C%96/index.md)

- [Tree Shaking诊断：从导出关系到实际产物](/view/learning/engineering/06-%E6%9E%84%E5%BB%BA%E4%BC%98%E5%8C%96/51-TreeShaking%E8%AF%8A%E6%96%AD.md)
- [sideEffects政策：保留必要初始化](/view/learning/engineering/06-%E6%9E%84%E5%BB%BA%E4%BC%98%E5%8C%96/52-sideEffects%E6%94%BF%E7%AD%96.md)
- [代码分割原理：静态边、动态边与运行时装载](/view/learning/engineering/06-%E6%9E%84%E5%BB%BA%E4%BC%98%E5%8C%96/52b-%E4%BB%A3%E7%A0%81%E5%88%86%E5%89%B2%E5%8E%9F%E7%90%86.md)
- [动态导入与Lazy Loading：加载时机与失败状态](/view/learning/engineering/06-%E6%9E%84%E5%BB%BA%E4%BC%98%E5%8C%96/53-%E5%8A%A8%E6%80%81%E5%AF%BC%E5%85%A5%E4%B8%8ELazyLoading.md)
- [Chunk划分：依赖共享、请求成本与缓存变化](/view/learning/engineering/06-%E6%9E%84%E5%BB%BA%E4%BC%98%E5%8C%96/54-Chunk%E5%88%92%E5%88%86.md)
- [构建缓存：输入指纹、产物复用与错误命中](/view/learning/engineering/06-%E6%9E%84%E5%BB%BA%E4%BC%98%E5%8C%96/55-%E6%9E%84%E5%BB%BA%E7%BC%93%E5%AD%98.md)
- [构建性能分析：阶段耗时与模块贡献](/view/learning/engineering/06-%E6%9E%84%E5%BB%BA%E4%BC%98%E5%8C%96/56-%E6%9E%84%E5%BB%BA%E6%80%A7%E8%83%BD%E5%88%86%E6%9E%90.md)
- [产物预算：把优化目标变成可失败约束](/view/learning/engineering/06-%E6%9E%84%E5%BB%BA%E4%BC%98%E5%8C%96/57-%E4%BA%A7%E7%89%A9%E9%A2%84%E7%AE%97.md)

### SSR与SSG · 3 课

[阶段目录](/view/learning/engineering/07-SSR%E4%B8%8ESSG/index.md)

- [SSR构建与请求渲染：服务器和浏览器两份入口](/view/learning/engineering/07-SSR%E4%B8%8ESSG/58-SSR%E6%9E%84%E5%BB%BA%E4%B8%8E%E8%AF%B7%E6%B1%82%E6%B8%B2%E6%9F%93.md)
- [SSG构建与数据时点：生成文件和更新政策](/view/learning/engineering/07-SSR%E4%B8%8ESSG/59-SSG%E6%9E%84%E5%BB%BA%E4%B8%8E%E6%95%B0%E6%8D%AE%E6%97%B6%E7%82%B9.md)
- [水合与同构边界：HTML复用、事件和初始状态](/view/learning/engineering/07-SSR%E4%B8%8ESSG/60-%E6%B0%B4%E5%90%88%E4%B8%8E%E5%90%8C%E6%9E%84%E8%BE%B9%E7%95%8C.md)

### 微前端 · 10 课

[阶段目录](/view/learning/engineering/08-%E5%BE%AE%E5%89%8D%E7%AB%AF/index.md)

- [微前端是什么：应用边界、交付与组合](/view/learning/engineering/08-%E5%BE%AE%E5%89%8D%E7%AB%AF/61-%E5%BE%AE%E5%89%8D%E7%AB%AF%E6%98%AF%E4%BB%80%E4%B9%88.md)
- [iframe嵌入与隔离：文档、来源和Sandbox](/view/learning/engineering/08-%E5%BE%AE%E5%89%8D%E7%AB%AF/62-iframe%E5%B5%8C%E5%85%A5%E4%B8%8E%E9%9A%94%E7%A6%BB.md)
- [postMessage通信：Origin、Source与版本协议](/view/learning/engineering/08-%E5%BE%AE%E5%89%8D%E7%AB%AF/63-postMessage%E9%80%9A%E4%BF%A1.md)
- [qiankun原理：HTML入口、生命周期和宿主协调](/view/learning/engineering/08-%E5%BE%AE%E5%89%8D%E7%AB%AF/64-qiankun%E5%8E%9F%E7%90%86.md)
- [qiankun主子接入：真实UMD产物与容器](/view/learning/engineering/08-%E5%BE%AE%E5%89%8D%E7%AB%AF/65-qiankun%E4%B8%BB%E5%AD%90%E6%8E%A5%E5%85%A5.md)
- [JS沙箱与CSS隔离：减少污染不等于安全执行](/view/learning/engineering/08-%E5%BE%AE%E5%89%8D%E7%AB%AF/66-JS%E6%B2%99%E7%AE%B1%E4%B8%8ECSS%E9%9A%94%E7%A6%BB.md)
- [路由通信与卸载：位置归属和资源生命周期](/view/learning/engineering/08-%E5%BE%AE%E5%89%8D%E7%AB%AF/67-%E8%B7%AF%E7%94%B1%E9%80%9A%E4%BF%A1%E4%B8%8E%E5%8D%B8%E8%BD%BD.md)
- [微前端方案对比：组件、iframe、qiankun与联邦](/view/learning/engineering/08-%E5%BE%AE%E5%89%8D%E7%AB%AF/68-%E6%96%B9%E6%A1%88%E5%AF%B9%E6%AF%94.md)
- [完整workspace练习：共享包、微应用与渲染](/view/learning/engineering/08-%E5%BE%AE%E5%89%8D%E7%AB%AF/69-%E5%AE%8C%E6%95%B4workspace%E7%BB%83%E4%B9%A0.md)
- [验收与交付：冻结源码、干净环境和证据范围](/view/learning/engineering/08-%E5%BE%AE%E5%89%8D%E7%AB%AF/70-%E9%AA%8C%E6%94%B6%E4%B8%8E%E4%BA%A4%E4%BB%98.md)

## 按原理验收

每完成一课，写出输入、依赖关系、转换阶段、输出以及失败出口，再改变一个条件验证预测。优化需要记录版本、冷/热状态、产物和功能回归；缓存命中不能替代正确性，测试覆盖率不能替代真实用户路径。微前端能挂载还不够，要证明卸载后事件、计时器、样式与路由状态有明确归属。

[原理图谱](../../原理图谱.md) · [完整学习路线](../../学习路线.md)

