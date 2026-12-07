# 鹤鸣的个人文档

使用 Vue 3 与 VitePress 搭建的个人知识库，按计算机基础、前端、后端、运维与独立全栈路线组织学习和实践。学习路线采用“方向 → 技术课程 → 阶段文件夹 → 独立知识点文件”，从基础逐步走到项目。

新增[企业后端与 SaaS 订单](docs/view/learning/backend-business/index.md)：51个独立知识点、9个阶段，从[第一个login接口与路由](docs/view/learning/backend-business/01-业务与接口设计/00-第一个接口与路由入门.md)开始；Node提供原生HTTP、Express Router、Koa Router三种独立写法，再对照NestJS/Python。课程贯通Token、SSO、角色/菜单/功能权限、多租户、数据库、订单状态、事务锁、Redis缓存与MQ。源码在 `examples/saas-orders-lab`，下载包为 `docs/public/learning/saas-orders-lab.zip`；实际运行与外部集成步骤在课程及验收记录中分别说明。

## 本地开发

准备 Node.js 18 或以上版本及 pnpm，在项目根目录执行：

```bash
pnpm install
pnpm docs:dev
```

开发地址以终端输出为准。站点的部署基础路径是 `/vite_vue_blogs/`，访问本地服务时也需要保留该路径。

## 构建与预览

```bash
pnpm docs:build
pnpm docs:preview
```

静态文件输出到 `docs/.vitepress/dist/`。部署时将该目录发布到 `/vite_vue_blogs/` 路径；如果更换部署路径，需要同步修改 `docs/.vitepress/config.mjs` 中的 `base`。

重新运行 `docs:build` 后，应先停止旧的 `docs:preview` 进程，再启动预览。VitePress 预览服务器会保留启动时的静态文件索引；构建替换带哈希的 JS 后，旧进程可能返回新 HTML，却对新的入口 JS 返回 404，表现为文章文字可见、目录无法展开或切换。编辑期间可用 `docs:dev`；验收构建产物时，使用新启动的预览进程。

预览启动后，可运行 `node scripts/check-preview.mjs http://127.0.0.1:4186/vite_vue_blogs/`，检查课程页引用的 JS/CSS 是否返回正确状态、类型，并与当前构建文件指纹一致。端口按实际预览地址填写；此命令检查资源加载，目录展开、连续切换与搜索仍需实际浏览器检查。

## 内容目录

学习路线位于 `docs/view/learning/`，站内入口为“学习路线”；顶栏、侧栏、首页和知识库使用统一的计算机、前端、后端、运维与全栈分组。

| 路线目录 | 学习内容 |
| --- | --- |
| `computer/` | 第一层：计算机基础知识。37 篇独立概念覆盖组成、操作系统、网络、数据结构、算法、编码、编译；另设七篇 HTTP、DNS、TCP、进程线程、堆栈、哈希表和 JavaScript 执行原理专题 |
| `fullstack/` | 独立全栈：技术、原理、架构、工程四能力；后端包含 Node.js、NestJS、Python/FastAPI 独立文章与项目，覆盖数据并发、交付观测、系统设计与 AI；另设 `12-专题说明/` 深入机制 |
| `javascript/` | 前端：语言、对象、异步、浏览器、工程与手写项目 |
| `es6/` | 110个独立知识点、12阶段：ES2015与现代语言扩展、解构、字符串/正则/数组/对象方法、Class/Module、装饰器、Mixin/Trait、柯里化、函数式与二进制；提案和历史API明确标注 |
| `promise/` | 前端独立专题：Promise、组合并发、A+ 规范、完整手写实现与官方套件 |
| `typescript/` | 前端：类型、泛型、类型运算、工程与类型安全项目 |
| `vue/` | 前端：Vue 3、生态、原理与后台、表单、工作流项目 |
| `react/` | 组件与交互、项目实践，以及用户原有的 26 篇 React 源码笔记 |
| `nextjs/` | 前端与全栈：App Router、服务端组件、SSR/SSG、缓存、接口、授权与知识笔记项目 |
| `engineering/` | 前端工程化：模块、AST、构建与编译器、样式、测试、Monorepo、优化、SSR/SSG、iframe 与 qiankun 微前端 |
| `python/` | 原有 Python 基础、进阶、高级与项目实战资料，按知识点整理 |
| `node/` | 运行时、异步、HTTP、流与背压、笔记服务、AI Chat 与 Agent 项目 |
| `node/09-数据与IO基础/` | I/O、同步异步、阻塞、并发线程、基础数据处理、数值精度、文件与 HTTP 读写 |
| `nest/` | TypeScript、依赖注入、路由、校验、鉴权、数据库、AI Chat 与 Agent 模块 |
| `nest/09-HTTP框架与模块基础/` | Express、Fastify、FastAPI 对照，适配器、装饰器、Controller / Service / Module 基础 |
| `ai/` | AI、LLM、token、Prompt、知识库、向量数据库、Wiki、知识图谱、LangChain 与问答项目 |
| `agent/` | Tools、Skills、MCP、Harness、上下文、规划、状态、记忆、路由、协作、执行环境与完整项目 |
| `redis/` | 后端：数据结构、可靠性、缓存、分布式原语与真实接入项目 |
| `operations/` | 运维：Linux、网络、Docker、Nginx、CI/CD、观测与恢复 |

每条路线的 `index.md` 提供完整学习顺序，课文按知识点独立保存，索引不重复计入知识点数量。阶段编号保留稳定地址；Node 与 Nest 的基础补充阶段按依赖提前展示，实际顺序由 `learning-paths.mjs` 的 `stageOrder` 配置，目录页、侧栏和上下篇保持一致。配套代码位于 `examples/`，站内项目课程提供对应源码下载；示例的依赖、启动与测试以各自 README 为准，与文档站依赖分离。

原有零散笔记仍可通过知识库查阅：

| 专题 | 内容与来源目录 |
| --- | --- |
| 前端基础 | JavaScript、CSS、浏览器、设计模式；来自 `problem/` 与 `learningNotes/` |
| Vue | 组合式 API、源码与问题排查；来自 `blogs/vue/` 与 `vue-problem/` |
| Vue 编译与样式 | `script setup`、编译宏、scoped 与 CSS v-bind；来自 `blogs/script/` 与 `blogs/style/`，统一归入 Vue 补充笔记 |
| React | React 与 Hooks；来自 `blogs/react/` |
| TypeScript | 类型基础与类型练习；合并 `blogs/typescript/` 与 `typescript-problem/` |
| 工程化 | webpack、Vite、VitePress、Babel 与环境配置 |
| Node.js | 原有 Node.js 笔记与新的分阶段路线 |
| 专题实践 | TipTap、微前端、小程序、emoji 与 HarmonyOS NEXT |

原有 Markdown 文件仍保留在 `docs/view/` 的对应目录中，专题根据共享分类规则合并展示，不改变文章地址。

## 维护文章

在原有目录添加 Markdown 文件即可。首页、知识库和文章侧边栏共用 `docs/common/article-metadata.mjs` 中的分类定义与 `articleSources` 规则；每个来源目录先按文件名规则匹配专题，未匹配时使用该目录的默认专题。课程和方向在 `docs/common/learning-paths.mjs` 注册，文章扫描支持递归阶段目录。

`docs/common/articles.data.mjs` 在构建时生成统一的文章数据，不需要手动维护文章数量。

推荐为新文章添加标题、真实写作日期和一级标题：

```markdown
---
title: 文章标题
date: 2026-12-04
---

# 文章标题

用一段简短文字说明这篇文章解决的问题，再展开具体内容。
```

日期可省略，未填写时不会显示虚构日期。列表标题依次使用别名、frontmatter 标题、正文标题或文件名，并移除文件名编号和扩展名；摘要从正文提取，代码块和 HTML 标签不进入摘要。

保留现有文件路径可以避免旧链接失效。重复的 `2.useState.md`、`3.useReducer.md` 作为兼容入口，引导到保留完整内容的 `useState.md`、`useReducer.md`，不重复计入文章数量；两个 VitePress 样例保留在侧边栏“站点维护示例”中，不计入学习文章。

图片放在 `docs/public/`，在文档中通过站点根路径引用。页面与组件中的本地跳转应使用 VitePress 的 `withBase()`，以兼容部署基础路径。

## 内容检查

独立全栈路线入口为 `docs/view/learning/fullstack/index.md`，范围与真实运行边界见 `fullstack-acceptance.md`；配套代码分别为 `examples/fullstack-lab/`（原生 Node.js + PostgreSQL 全栈切片）、`examples/fullstack-nest-lab/`（NestJS + SQLite 任务服务）和 `examples/fullstack-python-lab/`（Python/FastAPI + SQLite 任务服务）。课程与运行结果见 `learning-acceptance.md`；Node/Nest 基础扩充、独立 Promise/A+ 与 ES6 的历史结果见 `backend-foundations-acceptance.md`。

原理图、全局与监听补课，以及工程化、微前端、Next.js 的追加结果见 `principles-engineering-acceptance.md`。

2026-12-07 的 ES6 扩充、八组资料入口和全站图解复审见 `es6-visual-expansion-acceptance.md`。逐文件教学媒介选择记录在 [全站图解复审清单](./visual-coverage-review.md)，机器可读记录为 `visual-coverage-review.json`，包含当前文件SHA-256。通过 `node scripts/check-visual-coverage.mjs` 检查是否漏页、重复图、未知图ID或清单过期；修改内容后先重新审查，再使用 `--write` 更新报告。

学习路线卡片与课程总览提供用户指定的 ES6、JavaScript、Node、Nest、Next、React、Vue、Python 文档入口，来源分别标为教程、中文社区文档或官方文档。`latest`链接不会改变示例锁定版本，正文仍需按课程基线阅读。

原理图嵌入对应知识点正文，另有 `docs/view/原理图谱.md` 汇总。SVG 保存在 `docs/public/principles/`，使用本地字体与静态资源；窄屏支持图内滚动和打开完整图。图的节点、箭头、边界和读图文字在 `scripts/principle-diagrams-*.mjs` 分领域维护，额外的同机制文章复用由 `principle-diagram-document-links.json` 登记。`node scripts/build-principle-diagrams.mjs --write` 重建SVG，`--write-docs` 同步正文，`--write-atlas` 重建图谱，`--check` 验证图与源定义、正文引用一致；需要先查看补丁时使用 `--patch-docs` 或 `--patch-atlas`。导入生成器不执行写入，命令入口才运行相应操作。图示服务于具体机制，不代替正文与可执行实验。

```bash
pnpm docs:check
pnpm docs:build
```

`docs:check` 检查全部注册路线的阶段、文章唯一 URL、侧边栏覆盖、四方向分类和站内文档/资源链接，并拒绝含空格目标未正确包裹、在页面上变成原始文字的 Markdown 链接。构建还会检查 Markdown/Vue 编译与 VitePress 站内链接。长篇导入资料的外部图片依然依赖原图床；这些图片的可用性不等同于站内构建检查。

`node scripts/learning-depth.mjs` 生成全部课程的正文深度检查报告；也可传入 `javascript typescript vue` 等课程标识。它剥离代码块后统计中文讲解长度，并报告未设置独立入口的核心概念。长度只是审稿辅助，不能代替对原理、示例正确性和学习顺序的人工核对。

重新打包项目源码时，在所有示例目录就绪后运行 `py -3 scripts/package-learning.py`；React 与 Python 原资料示例使用 `docs/public/learning/package-examples.ps1`。打包会排除依赖目录、构建产物、缓存、真实环境配置和数据库。

打包后运行 `py -3 scripts/check-packages.py`，逐个核对 ZIP 内路径、文件集合与当前源码 SHA-256，检查遗漏、旧包、运行状态与依赖目录误打包。

本轮课程数量、示例与浏览器证据、导入来源检查及未验证范围记录在 `learning-acceptance.md`；`design-qa.md` 保留最初视觉改版的历史快照。
