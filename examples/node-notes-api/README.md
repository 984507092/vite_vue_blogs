# Node.js 个人笔记 API

对应博客 Node.js 路线。Node 24 LTS、ES modules、零第三方运行依赖；使用 `node:http` 和单进程 JSON 文件存储。

```powershell
cd examples/node-notes-api
npm ci
Copy-Item .env.example .env
npm test
npm start
```

解压下载包时，直接进入含 `package.json` 的目录。默认 `http://127.0.0.1:3100`，按 Ctrl+C 退出。新终端验证：

```powershell
$base = 'http://127.0.0.1:3100'
Invoke-RestMethod "$base/health"
$body = @{ title = '学习 Node'; content = '第一条笔记'; tags = @('node') } | ConvertTo-Json
$created = Invoke-RestMethod "$base/api/notes" -Method Post -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body))
$id = $created.data.id
Invoke-RestMethod "$base/api/notes?q=Node&page=1&limit=10"
Invoke-RestMethod "$base/api/notes/$id" -Method Patch -ContentType 'application/json' -Body '{"title":"更新标题"}'
Invoke-RestMethod "$base/api/notes/$id" -Method Delete
```

| 方法 | 路径 | 行为 |
| --- | --- | --- |
| GET | `/health` | 存活检查 |
| GET | `/api/notes?q=&tag=&page=1&limit=20` | 搜索、标签、分页 |
| POST | `/api/notes` | 创建，201、Location |
| GET / PATCH / DELETE | `/api/notes/:id` | 查看、局部更新、删除 |

列表返回 `{data,total,page,limit}`；单条返回 `{data}`；删除返回 204；错误返回 `{error:{code,message,requestId}}`。标题必填且 1—100 字符，正文最多 10000 字符，标签最多十个，请求体最多 32768 字节。`q` 搜索标题和正文，`tag` 精确匹配；分页从 1 开始，`limit` 最大 100。

`src/validation.js` 校验输入，`src/store.js` 串行写入临时文件再 rename，`src/app.js` 处理 HTTP，`src/server.js` 校验环境和退出。测试使用随机端口和临时目录；覆盖 CRUD、搜索分页、十二次并发创建、重新打开文件、坏 JSON/大请求/未知字段、路由及损坏文件。

教学边界：适合个人本地使用；无用户认证，不应直接公开到互联网。只允许一个进程写同一文件；临时文件替换能避免常见半文件读取，但没有 fsync 级掉电耐久保证。数据增大、需要多实例或事务时迁移数据库。不要手工清空损坏文件；先备份调查。备份在停止服务且写队列清空后复制整个 data 目录。
