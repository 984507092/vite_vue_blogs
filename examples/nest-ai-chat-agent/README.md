# NestJS：AI Chat 与只读 Agent

Node24、Nest12.6.3、TypeScript5.9.3、ESM/NodeNext。独立项目，拥有全部源文件，不依赖旁边Node示例目录。

```powershell
npm ci
Copy-Item .env.example .env
npm test
npm start
```

打开 `http://127.0.0.1:3400`，输入 `.env` 中Alice应用token。默认离线fake，输入Node/Nest运行工具检索；不调用公网模型。真实模式在服务器.env设置MODEL_PROVIDER=responses、OPENAI_API_KEY、OPENAI_MODEL，默认OPENAI_BASE_URL=https://api.openai.com/v1。兼容服务必须实现Responses协议。应用token和provider key是两种不同凭证；浏览器只能得到前者。

应用token预置Alice/Bob便于本机验收，不是注册登录系统；实际使用要用crypto.randomBytes生成不同长随机值。token映射在服务器校验，客户端不能传ownerId。要演进到账号系统，可复用前一知识库的JwtAuthGuard，将request.user.id接入相同service，不改变工具权限规则。

## DI结构

`SETTINGS`与`MODEL`为Symbol token。`ModelProvider`包装模型契约，`ChatService`组织上下文和历史，`AgentService`运行工具循环，`ToolsService`只读受权笔记，`AppTokenGuard`提取可信身份，`RequestLifetime`管理取消和退出，Controller只处理HTTP/SSE。DTO使用真实ValidationPipe；参数错误在发送SSE头之前返回400/401/404等JSON。

src/core.js为和Node路线相同的独立纯JavaScript内核（包内复制，自包含）；tsconfig allowJs/checkJs:false明确表示内核不做TypeScript静态检查，以行为测试验收，Nest包装与DTO等.ts代码严格编译。不要把“tsc成功”描述为JS内核已经严格类型验证。

## 流式协议

`POST /api/chat {message,sessionId?}`返回event:meta、delta、done；生成失败发送error，已发送头之后不再改HTTP状态。页面用fetch、ReadableStream、TextDecoder和双换行分帧，不用只能方便GET的EventSource。`POST /api/agent {question}`为JSON，data.status需检查completed/failed/limit_reached。健康/客户端位于/health、/、/client.js。

SSE写入等待drain，断开通过signal取消下游；默认15秒超时，requestId日志不记正文和凭证。Response SSE不套普通JSON EnvelopeInterceptor；@Res是此接口主动选择，普通JSON接口继续自动序列化。

## 历史、预算、工具

最多100内存会话、闲置30分钟清理、每会话40条历史、同会话并发409、跨用户404。序列化输入UTF8默认12000字节预算，按完整问答对裁剪，不是精确token；当前消息超限拒绝。只有completed后提交，取消/半流/失败不提交。重启历史丢失。

真实Responses adapter保持store:false、固定instructions、max_output_tokens1024，读取官方delta/completed事件，函数工具保持call_id一致并回传function_call_output。只允许search_notes/read_note，严格schema加服务端二次验证，结果按owner过滤；单轮4调用、总5轮、预算与重复call_id检测。未知工具和坏参数作为受控工具结果回给模型，不执行文件/终端/网络操作。

## 测试与范围

`npm test`先tsc，再串行16项：6项Nest真实HTTP验证DI流、Guard/DTO/体积、Agent、超时、断开取消和客户端；10项纯内核测试验证上下文、完整提交、SSE边界、工具越权、调用协议、上限和本地HTTP真实provider adapter。未提供真实API key，不运行计费云模型测试；本地协议验收不能替代真实provider联调。

公开运行前需TLS、账号、限流、并发容量、费用配额、持久会话与分布式锁；本例不把这些计划算成实现。预置笔记是只读内存fixture，不是数据库；持久知识库仍参照前一SQLite项目。停止服务器会取消在途生成。开发时改源码后重新npm run build，start只运行dist。
