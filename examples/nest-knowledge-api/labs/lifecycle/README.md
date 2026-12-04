# Nest 请求链与三种作用域

本目录复用上两层 `nest-knowledge-api/package-lock.json`：Node 24 LTS（本次 24.18.0）、Nest 12.6.3、TypeScript 5.9.3、reflect-metadata 0.2.2、Express 类型 5.0.6。不要在本目录单独执行 `npm ci`。

先进入下载解压后的 `nest-knowledge-api`，安装锁定依赖，再进入实验：

```sh
npm ci
cd labs/lifecycle
npm test
npm start
```

启动仅监听 `127.0.0.1:3534`。`LIFECYCLE_PORT` 可在启动前更改。实验不读主项目 `.env`、不连接数据库、不需要 JWT 密钥、不修改文章数据。结束使用 Ctrl+C，测试自行使用随机端口并关闭应用。

- `GET /context`：中间件生成请求标识 → Guard 记录顺序 → 参数装饰器提取标识 → 处理器。Guard 只观察顺序，不执行认证。传入同名请求头不会替换服务端生成的标识。
- `GET /singleton` 两次：服务和控制器编号保持不变，两个构造计数均为 1。
- `GET /scopes` 两次：单例左右相同且跨请求稳定；Request 左右相同、跨请求不同；Transient 对两个消费者不同，同一消费者重复方法调用相同。请求作用域沿依赖链传播，因此消费者与控制器各创建两次。

在一个全新应用连续请求两次 `/scopes` 后，关键计数应为 `singleton:1, request:2, transient:4, consumerLeft:2, consumerRight:2, requestController:2`。编号只是各类构造计数，不是全局唯一 ID。每次 `npm test` 新建隔离应用，五个真实 HTTP 测试覆盖顺序、防头部伪造、三类数量和缺少中间件时受控 500。

`npm test` 先以 strict、noUncheckedIndexedAccess、exactOptionalPropertyTypes 编译，再运行产物。独立配置继承主项目的 NodeNext、experimentalDecorators、emitDecoratorMetadata。本实验使用 Nest DI，未用手工 `new` 模拟容器。

完整代码在 `app.ts`，启动在 `main.ts`，断言在 `lab.test.ts`。配套五课位于 `docs/view/learning/nest/08-请求与生命周期/`；中间件与装饰器的局部片段只有结合完整模块注册才可运行。此实验不是登录系统，实例隔离不等于数据库事务、用户授权或持久恢复。
