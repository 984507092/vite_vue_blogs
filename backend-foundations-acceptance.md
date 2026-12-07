# Node、Nest、Promise 与 ES6 基础扩充验收

后续批注与工程化、Next.js、原理图追加结果见 [最新验收](./principles-engineering-acceptance.md)，本文件保留首次基础扩充快照。

验收日期：2026-12-04。本记录接续 `learning-acceptance.md` 的首次课程验收，保留此前结果作为历史，以下数量和范围对应本轮最终源文件。

## 本轮交付

用户要求补足 I/O、引擎、请求框架、线程与异步、数据处理和精度、读写、服务与模块基础，并独立学习 Promise、Promises/A+ 和 ES6。新增 96 篇独立知识点，继续使用“课程 / 阶段文件夹 / 知识点文件”的结构，阶段与总索引不计课程数。

| 课程 | 本轮新增 | 当前知识点 | 当前阶段 | 主要补充 |
| --- | ---: | ---: | ---: | --- |
| Node.js | 20 | 63 | 9 | I/O、同步异步、阻塞、并发并行、线程进程、Worker、数据处理、IEEE754、安全整数、BigInt、定点金额、文件三种 API、Stream、HTTP 与路由 |
| NestJS | 18 | 69 | 9 | Express、Fastify、Python FastAPI 对照、Nest 两种适配器、请求读写、装饰器、反射、Controller、Provider、Module、共享模块和异步服务 |
| Promise 与 Promise A+ | 26 | 26 | 5 | 状态、结果采用、thenable、微任务、组合器、取消和并发、A+ 2.2/2.3、解析、完整实现与官方测试 |
| ES6 · ES2015 | 32 | 32 | 6 | 绑定与作用域、函数、对象、类、集合、迭代器、生成器、模块、Proxy、Reflect、内建能力与库存项目 |

当前全站 13 条路线、78 个阶段、646 个独立知识点，加保留的 93 篇旧文，共 739 篇文章。前端包含 JS、ES6、Promise、TS、Vue、React；后端包含 Python、Node、Nest、Redis、AI、Agent；运维独立成方向。

FastAPI 是 Python ASGI 框架，Fastify 是 Node HTTP 框架。课程和运行环境分别说明；Nest 使用 ExpressAdapter 或 FastifyAdapter。既有 V8/JIT、libuv 课程保留并提供入口。ES2015 与后续语法、宿主 API 分开说明，Promises/A+ 与完整 ECMAScript Promise 的覆盖范围分开说明。

## 学习顺序与可见入口

Node 与 Nest 保留原路径，实际推荐顺序统一为 01 → 09 → 08 → 02 → 03 → 04 → 05 → 07 → 06。两份总目录、侧栏、路线页、阶段 index 和首末课手写导航均对应此顺序。新增基础位于环境介绍后，先于项目和 AI 集成。

顶栏前端菜单提供 ES6、Promise 与单独的“Promise A+ · 规范与实现”入口。Node/Nest 总目录与学习路线页另有显著基础入口和独立概念快捷链接。

修复 Node/Nest 中带空格的 `AI Chat与Agent` Markdown 目标，让链接正常渲染。`docs:check` 额外检测未解析、含空格的 Markdown 文档链接，避免只检查成功解析的链接而遗漏页面原始文字。两份根目录的 AI 阶段各 7 个链接已通过真实 HTML 锚点检查；阶段及首末课 108 项边界断言通过。

## 示例与文中代码

| 示例 | 本轮实际结果 |
| --- | --- |
| node-foundations | 8 项测试；21 段独立课文代码；真实 Worker、金额与临时文件演示 |
| http-frameworks-lab / Node | 严格 TS 编译、10 项真实 HTTP/DI 测试、15 个课例脚本 |
| http-frameworks-lab / Python | 4 项 TestClient/ASGI 测试、3 个课例脚本；另通过真实 Uvicorn/TCP 健康、创建、422 拒绝和同步/异步执行线程观察 |
| promise-aplus-lab | 12 项默认测试、31 段文中代码、完整官方套件 872 passing，退出码 0 |
| es6-lab | 10 项默认测试、55 段独立代码和 3 段真实项目导入代码；多文件 ESM 实时绑定/默认快照与库存往返 |

Promise 的取消审查发现两个竞态窗口：工厂微任务启动前取消、同步迭代器物化过程中取消。两项回归先失败、修复后通过，默认 12 项测试已包含它们。A+ 的 872 项验证仅针对规范范围，不宣称覆盖取消、宿主微任务队列、species 或原生拒绝追踪。

ES6 金额解析的疑似极限舍入问题经 21,000 个安全边界样本未复现，保留实现并补充安全上限与累计溢出回归。Node 金额使用 BigInt 分并从十进制字符串解析；两个课程的实现和教学边界各自说明。

正文深度审校剥离 frontmatter 和代码块统计：Node 新 20 课中文讲解最少约 1005、平均约 1084；Nest 新 18 课最少约 1016、平均约 1085；Promise 26 课最少 1032、平均 1322；ES6 32 课最少 905、平均 1010。长度仅用于避免提纲式空页，正确性另通过代码执行和独立审查核对。

## 下载包与文档检查

17 个 ZIP 已与当前源文件逐项 SHA-256 比对通过，排除依赖、环境、缓存、构建产物及运行数据库。Node 基础、HTTP 框架、Promise 均从全新解压目录实际独立安装和测试，验证本地依赖来源，测试后归档源文件字节保持一致。ES6 也从全新解压目录通过 10 项测试、库存运行与三个真实多文件 ESM 实验，零第三方依赖；文中代码作者检查读取仓库 Markdown，独立下载包不要求运行该脚本。

验证证据：

- `.design/package-validation/foundations-unique/acceptance.json`
- `.design/package-validation/promise-unique/acceptance.json`
- `.design/package-validation/es6-unique/acceptance.json`
- `examples/promise-aplus-lab/verification.json`
- `.design/foundations-final-check.log`

最终 `pnpm docs:check` 通过：739 篇文章、4587 个本地链接、13 条路线，并检查 Markdown/Vue 模板、独立概念、阶段入口、URL 唯一性和侧栏覆盖。`git diff --check` 通过，仅有 Git 行尾转换提示。

## 最终构建与浏览器

最终 `pnpm docs:build` 退出码 0，VitePress 1.6.4 完成客户端、服务端与静态渲染，耗时 223.55 秒，日志 `.design/foundations-final-build.log`。保留 Sass 旧 API、gitignore 高亮回退、较大 chunk 等提示，没有构建错误。构建后重新启动 4173 静态预览，开发服务已停止。

在真实浏览器中验证最终静态产物：Nest Module 独立课正常呈现完整正文与第 15/18 课位置；前端菜单显示 ES6、Promise、单独 A+ 入口，A+ 阶段可打开；ES6 总目录显示 32 课与六阶段；Node 显示 63 课、新增基础入口、实际九阶段顺序，AI 阶段 7 个目标正常渲染成链接。搜索“浮点”直接命中新增 IEEE 754 课与章节，最终学习路线页展示 6 条前端、6 条后端、1 条运维，并有 Node/Nest 基础快捷入口。浏览器 error 日志为空。四个新增源码包静态 HEAD 均返回 200。学习路线页保留在应用内浏览器。

## 教学边界

Node 请求体示例只保留有限应用内缓存，超限后继续排空再响应，不声称限制总接收流量；请求和头部超时受宿主检查粒度影响，不作为精确业务截止。Python TestClient/ASGI 测试与真实 Uvicorn/TCP 观察分别记录。示例不覆盖任意代码安全沙箱、生产负载或真实付费模型联调。

未提交、推送或公网部署。既有主站依赖和锁文件修改保留。旧课程与用户原资料路径继续保留。
