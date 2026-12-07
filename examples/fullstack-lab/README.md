# WorkspaceHub：全栈纵向切片

这是配套课程的精简项目：Vue 3 + TypeScript 页面、Node.js HTTP API、PostgreSQL 持久化与短任务后台处理。完成创建任务 → 同事务保存导出工作项 → 页面查询状态 → 返回 Markdown 文本，展示幂等、资源归属、版本冲突和结构化日志。

已实现：任务创建/列表/状态修改、用户归属、请求键与指纹冲突、乐观版本、数据库短任务队列、关键词检索、健康检查、页面错误态与手动任务刷新。列表只返回当前用户最近 200 项；关键词检索也只搜索这 200 项，不是全文索引或语义检索。

身份使用两个环境变量 Token 映射 Alice/Bob，仅用于本地教学。项目没有实现注册、密码、正式会话、团队成员管理、RAG、真实模型、外部对象存储、邮件、分布式消息服务或生产高可用；课程分别讲解这些能力如何接入。这里不把它们记为已实现。

## 环境与依赖

需要 Node.js 24+、npm、独立 PostgreSQL（Compose 示例固定 PostgreSQL 17）。站点根目录用 pnpm，本示例使用独立 `package-lock.json`，两者分开。

```powershell
Set-Location examples/fullstack-lab
npm ci
Copy-Item .env.example .env
```

编辑 `.env`：填写教学库 `DATABASE_URL`，将 `DEMO_TOKEN_ALICE` 与 `DEMO_TOKEN_BOB` 设置为不同的随机值。不要使用业务库，不要把真实 `.env` 提交或放进下载包。Token 只输入本地教学页面，页面仅在当前内存保存。

## 准备数据库与启动

可以使用自己的独立教学 PostgreSQL；也可以在 Docker 服务可用时，先填写 `.env` 再启动本项目专用 Compose 数据库：

```powershell
docker compose up -d --wait db
npm run migrate
npm start
```

`migrate` 只初始化教学表，没有生产迁移账本与升级策略。API 默认监听 `127.0.0.1:3100`。另开终端进入同一目录：

```powershell
npm run dev
```

打开 `http://127.0.0.1:5173`，输入 Alice 的 Token，创建任务，查看列表，再点“刷新任务状态”查看导出文本。把 Token 改为 Bob 应看不到 Alice 的任务。Vite 将 `/api` 代理到 3100；`npm run build` 只构建前端，生产静态托管与反向代理需要单独配置。

若改为容器运行 API，在完成表初始化并停止宿主 API 后执行 `docker compose --profile container-api up -d --build`。不要让两项 API 抢占 3100。Compose 的数据库端口和 API 端口均仅绑定回环地址；数据库命名卷用于保留数据。`docker compose stop` 停止服务，不会清空卷。示例凭据只适用于隔离本地实验。

`--wait` 需要支持该参数的 Compose v2，等待数据库健康后再迁移；较旧版本先用 `docker compose ps` 确认 db 为 healthy。

## 接口契约

除健康检查外，接口需要 `Authorization: Bearer <教学 Token>`。

| 接口 | 行为 |
| --- | --- |
| `GET /api/health/live` | API 进程存活 |
| `GET /api/health/ready` | 数据库查询成功才返回 200，否则 503 |
| `GET /api/tasks` | 当前用户最近 200 项 |
| `POST /api/tasks` | JSON title/body；需要 `idempotency-key`，新建 201、重放 200、不同内容复用键 409 |
| `PATCH /api/tasks/:id` | JSON version/status，旧版本 409，无权资源 404 |
| `GET /api/jobs/:id` | 当前用户的 pending/done 状态和文本结果 |
| `GET /api/search?q=关键词` | 当前用户有限列表的关键词基线 |

响应保留真实 HTTP 状态；错误有 requestId；日志不保存 Token 和正文。导出在工作执行时读取任务当前版本，结果保存进数据库，随后修改任务不会自动更新已有导出。幂等重放返回首次创建响应快照，最新状态通过 GET 查询。生产系统还需定义请求键保留期、配额、分页、HTTPS、限流与正式身份撤销。

后台每秒尝试领取一个短任务，`FOR UPDATE SKIP LOCKED` 在同数据库事务内完成读取与写结果。失败回滚后仍是 pending，下轮可再尝试；本例没有最大重试、死信、租约和外部副作用。不要在这个持锁事务里调用慢模型、发邮件或上传文件，相关扩展按队列专题重新设计。

健康响应与启动日志都包含 `BUILD_ID`，本地默认 development；发布时设置为提交号或镜像对应标识，验收时与预期产物核对。

## 本地 AI 协议实验

新增 `ai/` 独立实验，不依赖数据库、网络或付费模型：固定文档 → Unicode 切块 → 可注入 embed 接口 → 修订发布 → owner 过滤召回 → 假模型请求搜索工具 → 应用校验执行 → 引用校验 → 最终摘录。

```powershell
npm run test:ai
npm run ai:demo
```

`createTeachingEmbedder` 仅对六个字面关键词计数，`createTeachingModel` 只摘录第一条证据。它们用于观察协议和权限，不具备真实语义理解、推理、近似索引或模型质量保证。`ai/eval.jsonl` 的 8 条固定用例检查正常来源、无答案、越权与预算，20 条测试还覆盖修订迟到、删除、非法工具、call ID、取消、超时、未引用来源失效和重复证据预算。索引与状态在内存中，重启不保留，没有写工具或有副作用恢复。

真实接入位置：`embed(text,{signal}) -> Promise<number[]>` 与 `model.next({messages,tools,signal}) -> Promise<工具请求或最终答案>`。适配器由服务端持有密钥，负责把供应商协议转成 `lab.mjs` 顶部契约、限制输出并尊重取消；更换 Embedding 模型需重建索引并做真实检索评测。引用检查只证明来源 ID、修订与权限，不能证明任意生成结论真实。

## 验证

```powershell
npm test
npm run typecheck
npm run build
```

默认测试使用内存仓储，验证真实 HTTP 请求、输入校验、归属、幂等冲突、旧版本冲突与导出合约；它不能验证 PostgreSQL 锁、SQL 和持久化。

真实数据库测试只允许回环地址、数据库名 `workspacehub_lab_test`，拒绝 URL 查询参数和片段；需先自行准备该独立测试库。测试创建随机 schema 并在结束时只删除本次 schema。

```powershell
$env:RUN_PG_TEST = '1'
$env:TEST_DATABASE_URL = 'postgres://你的教学用户:你的教学密码@127.0.0.1:55432/workspacehub_lab_test'
npm run test:postgres
```

未启用时测试显示 skipped，不能记录为通过。生产部署、Docker/K8s、真实数据库和真实 AI 的执行结果以仓库 `fullstack-acceptance.md` 为准。SQL 与容器配置存在不等于已执行。
