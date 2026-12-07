# Next.js 知识笔记实验室

独立 App Router 项目：Next 16.5.0、React/React DOM 19.3.1、TypeScript 5.9.3、Node 24.x。版本于 2026-12-04 从官方 npm 元数据和 Next 文档核验，并由独立 package-lock 固定。不要安装到宿主博客。

## 启动

复制 .env.example 为 .env.local。SESSION_SECRET 必须改为自己的随机高熵值，可在本机终端生成，勿提交或发到聊天：

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run typecheck
npm run dev
```

打开 http://127.0.0.1:3600 。默认教学登录码是 `local-learning-password`，与 .env.example 的 TEACHING_LOGIN_CODE 对应；选择 Alice 或 Bob。这个公开码仅供本机演示，不是生产密码或真实账户服务。

- SESSION_SECRET：服务器签名密钥，至少 32 字符。
- TEACHING_LOGIN_CODE：教学登录码，至少 12 字符；服务端与 HTTP 验收脚本一致。
- APP_ORIGIN：浏览器真实入口源，默认 `http://127.0.0.1:3600`，必须精确匹配，不能用任意客户端 Host 替代。
- SESSION_SECURE_COOKIE：本机 HTTP 为 false，实际 HTTPS 部署应为 true。
- NOTES_DATA_NAME：.data 内的简单 JSON 文件名，默认 notes.json；不接受任意路径。

改环境后重启当前进程。仅监听回环地址；端口冲突先核对进程，不结束所有 Node 程序。

## 可用功能

登录、会话过期、退出；当前用户笔记列表、标题/正文/标签搜索；创建、详情、编辑 revision 冲突、删除；文件重开持久化；跨用户读改删拒绝。正文只显示文本，不执行 HTML。

`/lab` 有 Client 计数器与 Server Suspense 慢片段，展示初始 HTML、水合交互和异步分段。`/api/lab/clock` 是明确动态且 no-store 的时钟接口。

## 生产构建与真实 HTTP

```sh
npm run build
npm start
```

默认 dev/build 使用锁定版本的 Turbopack。备用脚本 `dev:webpack` 和 `build:webpack` 显式选择 Webpack；本次验证的是默认 Turbopack，未声称备用模式也实跑。next.config 使用 experimental.cpus:1 限制生成工作者；重型构建串行，不承诺所有原生编译线程都单一。

另开 PowerShell，对已经运行的本机 Next 进行验收：

```powershell
$env:TEACHING_LOGIN_CODE = 'local-learning-password'
$env:NEXT_LAB_BASE_URL = 'http://127.0.0.1:3600'
npm run test:http
```

脚本仅允许 loopback，使用真实登录 Cookie，创建自己的验收记录，验证 401/400/201、Bob 404、版本 409、更新、删除和 SSR 文本，并清理该记录。不删除既有笔记。

## 文件地图

- app：路由、layout/page、loading/error/not-found、Client 表单和 Server Actions。
- src/lib/server.ts：server-only 组合层，连接 Next Cookie、环境、仓库与 API。
- src/core/validation.ts：运行时字段、范围与未知字段验证。
- src/core/repository.ts：单进程队列、owner/revision、临时文件替换与快照；序列化后、写入前检查 8 MiB，读取则在 readFile 完整读入后检查 8 MiB。这不是防止外部超大文件读入内存的硬上限。
- src/core/session.ts：HMAC 签名、有效期、允许的教学主体。
- src/core/http.ts / api.ts：Origin、32 KiB 实际字节读取、媒体类型与状态映射。业务正文最多 12000 UTF-8 字节，常见中文约 4000 字；标题与标签另有限制，拒绝不支持的控制字符。Action传输为64 KiB，为表单字段、转义与框架元数据预留余量。
- test：Node 核心/Request 服务测试与真实 HTTP 运行脚本。

## 缓存模式与 API 基线

项目明确 `cacheComponents:false`，按官方“Caching without Cache Components / Previous Model”解释 fetch 默认不进持久数据缓存；路由仍可能被预渲染。当前官网推荐新项目可能默认启用 Cache Components，不能混用两套规则或套用 Next 14 默认。

私有页面按 Cookie 读取，API 返回 private,no-store。写 Action 先重新授权和验证、提交仓库，再 revalidatePath 与 redirect。没有把缓存失效当数据库事务；生产多实例缓存仍需平台协调。

## 实际验证与边界

2026-12-04，Node 24.18.0：

- Node 测试 9 / 9：字段、中文UTF-8边界、持久 CRUD、并发写与快照、会话篡改/过期、Origin、流式 JSON、Route 服务与写入总预算。
- 应用严格 typecheck 通过；第三方声明使用 skipLibCheck，不关闭应用 strict。
- 默认 Turbopack 生产 build 通过，页面生成使用 1 worker；真实 dev 和生产 start 都已运行。
- 真实 Next HTTP：会话、4000中文正文合法创建、4001中文业务拒绝、超32 KiB传输拒绝、CRUD、旧版本冲突、跨用户拒绝与 SSR 通过。
- 浏览器 dev：Alice 登录、创建、编辑 revision 1→2、刷新保持，/lab 慢片段与计数 0→1，控制台无错误。删除仅验证确认弹窗并取消；HTTP 删除独立通过，未冒称浏览器已执行删除。
- 浏览器 production：七个标签触发业务错误后标题、标签与正文全部保留；改为合法标签并提交4000个常见中文（12000 UTF-8字节），Server Action成功创建详情。/lab观察到fallback先出现、慢片段随后完成，计数0→1，控制台error为空。

NoteForm的标题、标签与正文全部使用受控状态。React19函数Action正常完成会重置非受控字段，即使返回的业务状态带error；因此不能只用defaultValue就声称预期失败后保留草稿。客户端显示正文UTF-8字节计数，超业务预算禁止普通提交，服务器仍执行同一验证。

这是单进程本地教学持久化。队列不跨进程，文件 rename 不是完整数据库事务或断电保证；没有多实例锁、注册、找回、登录限流、逐 token 撤销、分享授权、富文本清洗、协作编辑或 AI。注销只删除当前 Cookie，复制 token 到期前仍可能有效。生产需成熟认证、TLS、数据库/持久卷、备份与容量设计。

下载打包应排除 node_modules、.next、.data、.env.local、缓存和日志，只分发源码、测试与锁。部署前重新核对官方安全更新；本次构建成功不是公开环境安全审计或负载证明。
