# 学习库扩充与分类验收

本文件记录首次扩充快照；同日追加的 Node/Nest 基础、Promise/A+ 与 ES6 最新数量和验收见 [基础扩充验收](./backend-foundations-acceptance.md)。

日期：2026-12-04。范围为本地文档、示例源码、下载包与浏览器验收；没有提交、推送或发布线上。

## 课程与分类

首页课程、首页专题、顶栏、侧栏、学习路线和知识库使用相同的前端 / 后端 / 运维元数据。AI、Agent、Python、Node.js、NestJS 和 Redis 均归后端；部署、监控与恢复有独立运维路线。知识库支持方向、专题、阶段、关键词和展开数量组合，URL 保存状态，进入文章后返回仍可恢复。

| 方向 | 课程 | 独立知识点 | 阶段 |
| --- | --- | ---: | ---: |
| 前端 | JavaScript | 73 | 7 |
| 前端 | TypeScript | 54 | 5 |
| 前端 | Vue | 65 | 6 |
| 前端 | React | 37 | 5 |
| 后端 | Python | 76 | 5 |
| 后端 | Node.js | 43 | 8 |
| 后端 | NestJS | 51 | 8 |
| 后端 | Redis | 36 | 5 |
| 后端 | AI | 40 | 5 |
| 后端 | Agent | 51 | 6 |
| 运维 | 运维与交付 | 24 | 5 |

合计 11 路线、65 阶段、550 个知识点。索引不计入知识点；加上保留的 93 篇旧文，知识库共 643 篇。课程位于 `docs/view/learning/<课程>/<序号-阶段>/<序号-知识点>.md`，各阶段与课程均有 `index.md`。

课程正文解释概念、机制、使用边界、代码、错误与验收。JavaScript、TypeScript、Vue、Node、Nest、AI、Agent 的核心机制另有较长讲解；字数仅作为审稿辅助，不能替代示例执行与事实检查。来源文章中的作者口吻、历史版本和外部图片保留并标明边界。

## 文档与源码检查

- 最终 `pnpm docs:check` 通过：643 条文章、3835 条本地链接，检查阶段入口、独立概念入口、URL 唯一性、侧栏覆盖、Markdown 与 Vue 模板解析。
- `git diff --check` 通过；保留外部已修改的主站依赖与锁文件。
- 原 React 26 份、Python 46 份 Markdown 共 72/72 源文件 SHA-256 与字节数保持一致；Python 原项目 25/25 源码哈希一致。源目录只读。
- 原始 React 19 号笔记拆为 useMemo 与 useCallback 两页，保存对应来源连续片段，原文可重构；两篇旧重复 Hooks 路径保留兼容入口。
- 皮辟、`ppblogs.cn`、`gitee.com/pimingyu` 在文档源代码中零命中。原其他作者引用与官方资料链接保留。

## 示例验证

| 示例 | 实际验证 |
| --- | --- |
| React knowledge list | 5 项测试、严格类型检查 |
| Python Todo API | 8 项 FastAPI 测试 |
| JavaScript lab | 19 项测试；82 段脚本语法、67 段 Node 示例及四组多文件模块实验 |
| TypeScript lab | 默认 9 项测试；严格编译；85 段课程 TS 编译与执行；12 类型案例（2 接受 / 10 拒绝）；声明、模块增强与两个 workspace 消费者 |
| Vue workbench | 7 项测试、vue-tsc、生产构建；65 课例（30 SFC 编译 / 35 Node 断言） |
| Node notes API | 原 7 项测试，另有 V8 / libuv 两项运行实验测试 |
| Nest knowledge API | 原 11 项测试；Prisma 真实 SQLite 迁移与事务回滚；Socket.IO / Schedule 两项；对象存储本地签名；生命周期五项真实 HTTP 测试与严格编译 |
| Node AI Chat / Agent | 14 项测试，离线模型与本地协议适配 |
| Nest AI Chat / Agent | 16 项测试，严格编译、SSE、取消、预算与本地协议适配 |
| AI learning | 13 项测试；32 个标准库示例；4 个无密钥 LangChain 实验 |
| Agent lab | 8 项执行核心测试与 51 个独立脚本；真实 LangGraph 六项测试 |
| Redis lab | 4 项单元测试、8 项真实 Redis 集成（含父测试），服务端 Redis 7.0.15、node-redis 6.4.0 |
| Operations lab | 2 项测试，含真实 HTTP、异常请求不崩溃、备份恢复与完整性拒绝；Compose 配置解析 |

重复运行不累加为新覆盖。示例的内存仓库、离线模型、沙箱与协议演示都有明确教学边界。

独立审查修复了异常 URL 导致未处理拒绝、Redis 两次缓存校验不一致、容器命名卷与宿主备份路径混淆；TypeScript 另修复规范化路径跨源、未类型化 patch 覆盖 ID、响应结构边界，并补版本保护删除。

## 下载包与浏览器

- 13 个 ZIP 均提供对应源码、必要配置、锁文件与说明。`scripts/check-packages.py` 将每个包与当前源文件逐项比对 SHA-256，拒绝遗漏、旧内容、路径穿越、依赖、缓存、真实环境配置和运行数据库；最终全部通过。
- 从 ZIP 解压到全新隔离目录，JS / TS / Vue 安装、测试、类型检查、构建及 workspace 实验通过，无祖先仓库依赖泄漏。Redis 包在干净目录中再次通过 4 单元与 8 集成测试；运维包再次通过 HTTP 与恢复测试。
- 浏览器已验证三方向菜单、方向与专题过滤、阶段与关键词叠加、文章面包屑、上下篇、返回筛选状态；390×844 知识库没有横向溢出。
- JS 学习清单实际新增、完成、hash 筛选和刷新持久化通过；Vue 管理路由授权 / 撤权、表单错误 / 提交 / 新增字段、工作流批准 / 拒绝路径通过，两项目控制台错误为空。
- Node / Nest AI 演示浏览器验证离线流式聊天和 `search_notes → read_note → completed`，没有真实付费模型调用。

## 生产构建

最终 `pnpm docs:build` 退出码 0，VitePress 1.6.4 完成客户端、服务端与全站静态渲染，耗时 193.00 秒。日志位于 `.design/final-learning-build.log`。构建保留 Sass 旧 API、未知 gitignore 高亮回退和部分 chunk 大于 500 kB 的提示，没有构建错误。

重启静态预览后，在 `http://127.0.0.1:4173/vite_vue_blogs/` 实际看到 643 篇、三方向分组与 Node 43 / Nest 51 等最终数量；学习路线完整呈现独立概念入口，全文搜索 token 命中 AI token 课程及其章节，浏览器 error 日志为空。最终学习路线页保留在应用内浏览器。

## 范围边界

Docker 守护进程当前不可用，因此 Compose 配置已解析，实际镜像 / Nginx 容器 / 命名卷恢复链路尚未执行；本机服务和文件恢复测试不能替代该链路。没有公网部署、真实云对象存储上传、真实付费模型 Key、生产负载、跨机 Redis Sentinel / Cluster 或完整 WCAG 验收。

用户提供的大纲用于补充课程体系。TypeORM、生产 BullMQ / MQ、完整 SaaS / IM / 秒杀 / 微服务平台、任意代码执行安全沙箱等没有被宣称为已交付生产系统；已有原理、契约实验和后续扩展明确区分。其他作者原图床图片仍依赖外网。

清理八个旧 AI / Agent 空目录的命令被自动审批策略拦截（未提供更细原因），空目录保留，里面没有文章，不参与 Git 文件、课程数量或站内导航。
