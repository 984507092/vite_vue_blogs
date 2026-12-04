# Node 原生 HTTP：AI Chat 与只读笔记 Agent

Node24 ESM、零外部运行依赖。此例是独立项目，解压后在 package.json 目录执行。

```powershell
npm ci
Copy-Item .env.example .env
npm test
npm start
```

打开 `http://127.0.0.1:3300`，在页面填入 `.env` 的 Alice 应用 token。默认 `MODEL_PROVIDER=fake`，输出明确标注“离线 fake”，不调用模型、不计费、不表示模型质量。示例笔记预置在 src/core.js：Alice 可查 Node Stream / Nest DI，Bob 只有自己的私有笔记。问题输入 `Node` 或 `Nest` 可观察 search_notes → read_note → final 的完整三轮链路。

页面提供流式聊天、Agent、停止、新会话；使用 fetch POST，Authorization 只携带应用访问 token。供应商 key 始终留在服务器，浏览器不接收它。示例 token 是公开的本地教学值，实际使用请运行以下命令为每人生成不同随机 token，再更新 APP_TOKENS：

```sh
node --input-type=module -e "import{randomBytes}from'node:crypto';console.log(randomBytes(32).toString('hex'))"
```

## 真实 Responses provider

在服务器 `.env` 设置 `MODEL_PROVIDER=responses`、`OPENAI_API_KEY`、`OPENAI_MODEL`（填入账户实际可用且支持 Responses/工具调用的模型 id），默认基址 `https://api.openai.com/v1`。重启后健康检查和 SSE meta 都显示 responses。真实请求可能计费；默认自动测试不发公网模型请求。兼容服务必须支持本文使用的 Responses 协议，不能把 Chat Completions URL 直接填进来。

adapter 直接用 Node fetch POST `/responses`，设置 `store:false`、`max_output_tokens:1024`，读取 `response.output_text.delta`，只在 `response.completed` 后提交聊天历史。函数调用使用 `function_call` 和同一 `call_id` 的 `function_call_output`；保留整轮 output 供下一轮继续，不将 reasoning/function call 随意转成 assistant 普通文本。base URL 仅由管理员环境指定，HTTPS 或测试用 loopback HTTP，不接受用户传 URL/key/model。

## 接口与SSE

- `POST /api/chat`：`{message, sessionId?}`；Bearer 应用token；成功为SSE，event依次含 meta、多个delta、done，失败含error且无done。
- `POST /api/agent`：`{question}`；返回JSON `{data:{status,answer?,trace,steps,error?},requestId}`，业务终态可能completed、failed、limit_reached，HTTP200本身不表示任务完成。
- `GET /health`、`GET /`、`GET /client.js`：本机健康和同源教学客户端。

```powershell
$headers=@{Authorization='Bearer local-alice-learning-token'}
Invoke-RestMethod http://127.0.0.1:3300/api/agent -Method Post -Headers $headers -ContentType 'application/json' -Body '{"question":"Node"}'
curl.exe -N http://127.0.0.1:3300/api/chat -H 'Authorization: Bearer local-alice-learning-token' -H 'Content-Type: application/json' --data-binary '{"message":"Node"}'
```

## 历史与资源边界

消息1—4000字符，请求16KiB；上下文默认12000 UTF-8字节（JSON序列化后测量，**不是精确token数**），从最旧完整问答对开始裁剪，当前消息过大直接拒绝。固定系统提示和1024输出token另有余量；不同模型token限制仍需按官方规格设置。聊天历史最多40条、最多100会话、闲置30分钟过期，内存存储重启丢失。相同会话同时生成返回409，另一用户会话返回404；只提交完整成功答案，取消/错误不写部分输出。

请求关闭通过 AbortController 传到 fetch；超时默认15秒；上游无completed即断流算失败。SSE的200只表示已经开始，客户端必须读done。写下游背压时等待drain且支持signal。服务退出取消全部请求。日志只含requestId、路径、状态、耗时，不含prompt/token/key；error事件带requestId。

Agent仅注册search_notes/read_note，schema additionalProperties=false且服务端二次验证；每轮最多4工具、最多5轮、call_id不可重复、工具结果只读当前owner、限制内容长度与轨迹预算。模型发来delete_note或伪造ownerId不会执行。工具数据不可信，系统提示不能保证彻底消灭提示注入，因此依赖只读能力和服务端权限边界。

## 验证证据

`npm test` 14项：UTF-8预算与完整轮裁剪、会话归属/并发、成功提交、取消不提交、分块SSE、工具schema/越权、完整Agent、重复call_id/坏JSON/步数上限、真实adapter的本地HTTP协议验收、上游提前EOF、HTTP/SSE、DTO/限额、超时脱敏、真实断开取消。协议服务器证明请求和解析逻辑，**不是实际云模型成功证据**。

没有持久聊天、多实例锁、生产账号、TLS终止、分布式限流或费用配额；不要直接公开演示token。需要真实持久笔记可把 NoteTools 的数据来源替换为先前笔记项目的受权仓库，并保留相同工具边界与回归测试。
