# HTTP 框架与 Nest 模块基础实验

本包分别演示 Express、Fastify、Nest 的两种 HTTP 适配器，以及 Python FastAPI。Fastify 是 Node 框架，FastAPI 是 Python 框架，名称接近但不能替换导入或互作 Nest 适配器。

## Node 环境与运行

Node 24 LTS（本次 24.18.0）、TypeScript 5.9.3、Nest 12.6.3、Express 5.3.0、Fastify 5.12.8。依赖版本与 Nest 两官方 adapter 声明一致，独立 package-lock.json；不依赖博客 node_modules，不需要 API key 或数据库。

```sh
npm ci
npm test
npm run lessons
npm start
```

默认 Express `127.0.0.1:3545`。PowerShell 可设置 `$env:FRAMEWORK='fastify'`、`nest-express` 或 `nest-fastify`，再 `npm start`；清理变量用 `Remove-Item Env:FRAMEWORK`。`PORT` 可改端口。结束使用 Ctrl+C。Nest 路由有 `/api` 前缀，原生框架路由没有。实验的 POST 不代表同一个共享生产数据服务：Express/Fastify 返回教学固定项，Nest 服务在单进程内存存储，重启丢失。

`npm test` 先 strict 编译，再串行运行 30 个测试（原10项基础，加全局组件10项、监听5项、事件5项）。`npm run lessons` 顺序运行 23 个 Node 课例；HTTP课例创建随机环回服务并关闭，事件课例使用真实Nest应用上下文。`src/nest-app.ts` 是完整 DI、模块、DTO、异步 factory 和元数据实现，课例没有用手工 new 冒充 Nest 容器。

新增事件依赖仅 `@nestjs/event-emitter` 12.0.3 与其 `eventemitter2` 6.4.9，peer范围已核对支持Nest12。全局组件示例在 `src/global-app.ts`，通过 `createGlobalApp('module')` 与 `createGlobalApp('imperative')` 对比APP_*绑定和useGlobal*取得容器实例；运行方式分别是 `node lessons/lesson-19.mjs` 至 `lesson-23.mjs`。教学凭据由每个应用随机生成，只供测试从容器取值，无公开登录/密钥端点，不等于完整身份系统。

`src/listening.ts` 显式等待Express listening/error、验证端口冲突并按宽限关闭HTTP连接；`lesson-24.mjs`还验证Nest关闭后端口重用。`npm start`实际启动入口已复用该监听方法；信号处理只关闭本进程拥有的应用。强制HTTP连接关闭不停止任意业务计算，不包括升级WebSocket，宽限计时也不是实时硬中断。

`src/event-app.ts` 使用真实 `@OnEvent`。应用就绪后才能发布，emit只返回是否匹配监听，不等待异步完成；emitAsync观察监听Promise，但默认suppressErrors:true可能把失败抑制为undefined。失败传播示例显式false，事件工作拥有人负责协作取消和清理。它不是可靠消息队列，重启丢状态、重复事件不自动去重，移除监听不打断已启动函数。

## Python 环境与运行

进入 `python/`。本次 Python 3.12.13，要求 3.11+；使用 uv 创建独立 `.venv` 并从 uv.lock 固定安装。FastAPI 0.165.1、httpx 0.29.0、pytest 9.2.0、Uvicorn 0.55.0。

```sh
uv sync --frozen
uv run --frozen pytest -q -p no:cacheprovider
uv run --frozen python lesson_08.py
uv run --frozen python lesson_09.py
uv run --frozen python lesson_10.py
uv run --frozen uvicorn app:app --host 127.0.0.1 --port 3546
```

TestClient 执行真实 ASGI 应用与 Pydantic，但不经过 TCP、Uvicorn 或反向代理；并发测试用两个请求进入同一事件屏障验证让出，不用毫秒阈值声称性能。`/execution/pair` 只供隔离应用中的一次双请求机制实验，不是生产同步设施。TestClient 当前有 Starlette/httpx 弃用提示，测试不隐藏它。sync def 由框架调度到线程池；async def 里直接调用普通函数仍在事件循环线程。

## 文件与边界

- `src/express-app.ts`：路由、JSON 字节上限、中间件、Express5 Promise 错误与回调 next(error)。
- `src/fastify-app.ts`：schema、hook、序列化与错误响应。
- `src/nest-app.ts`：ExpressAdapter / FastifyAdapter、Controller、Service、Module、共享提供者、异步提供者、反射元数据。
- `src/global-app.ts`：@Global可见性、APP_PIPE/GUARD/FILTER/INTERCEPTOR与useGlobal*、服务端教学凭据和参数政策。
- `src/listening.ts`：Express listening/error/close、活动连接宽限与释放；`src/event-app.ts`：订阅就绪、事件Promise和协作关停。
- `lessons/`：23 个完整独立观察脚本与只负责启动关闭的 support。
- `python/`：FastAPI app、4 个测试和3课脚本；每次工厂创建独立内存数据。

课程在 `docs/view/learning/nest/09-HTTP框架与模块基础/`，共26课，站点读者通过下载包运行。课程讲解机制，不提供完整登录、数据库、持久化、生产压测或云部署声明。不要把类型标注、序列化 schema、元数据 label 或请求标识当成用户授权；新增Guard明确验证应用生成的教学凭据，未将用户角色头部直接当身份。
