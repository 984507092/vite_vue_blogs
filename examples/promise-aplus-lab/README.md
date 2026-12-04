# Promise 与 Promises A+ 实验室

独立教学项目，Node.js 22+，实现与离线示例无第三方运行依赖。固定开发依赖 `promises-aplus-tests@2.1.2` 只用于官方协议测试，不加入博客主站依赖，也不用于生产运行。

## 运行

从站点下载 `promise-aplus-lab.zip` 并解压，进入含本文件的目录：

```sh
node --version
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run test:aplus
npm run demo
```

首次安装需要 npm 网络或完整缓存；安装后测试和 demo 均离线运行，无模型、服务或密钥。若只读实现、运行默认测试和 demo，可不安装开发依赖。官方测试工具较旧，安装可能输出其历史依赖弃用警告；它被固定为开发工具，未作为服务部署。

## 文件与范围

- `src/promise.cjs`：CoursePromise、解析采用、反应调度、catch/finally 和常见组合器。CommonJS 入口用于官方 runner 适配，现代私有字段与 queueMicrotask 需要受支持的 Node。
- `adapter.cjs`：直接驱动本项目类的 resolved、rejected、deferred，没有替换成原生 Promise。
- `src/control.mjs`：原生 Promise 实现的 delay、withDeadline、mapLimit。它们是任务生命周期工具，不是 A+ 规范的一部分。
- `test/promise.test.mjs`：值与错误传播、一次读取、接收者、锁定、重复通知、自解析、finally、组合与五千层有限链。
- `test/control.test.mjs`：预取消、途中取消、截止时间、并发上限、输入顺序与失败后停止领取；另验证factory启动前同步取消与展开iterable期间取消均不会启动工作。
- `test/async-await.test.mjs`：原生 async 的同步前缀、返回 Promise 身份、调用前参数错误、await 恢复、串行与并发启动、局部拒绝边界、异步谓词与等待清理。它们验证引擎语言语义，不计作手写类的 A+ 测试。
- `demo.mjs`：采用、组合、离线并发任务和超时的可见输出。
- `scripts/check-lessons.mjs`：作者从文档仓库逐块执行课程代码，并区分 ESM 与 CJS 适配器；独立 ZIP 不含课程 Markdown，无需运行这个命令。

## 实际验证

2026-12-04，Node.js 24.18.0、npm 12.2.0：

- `npm test`：19 / 19 默认测试通过，包含原 12 项实现/控制测试和新增 7 项原生 async/await 语义测试。
- `npm run test:aplus`：此前官方固定套件输出 `872 passing`，退出码 0，约 20 秒。本次补课未改核心实现、适配器与 lock，指纹一致，因此未重复官方运行；新增语义测试不算作 A+ 用例。
- `npm run demo`：采用值 7，all 返回 [1,2]，allSettled 保存成功/拒绝记录，并发池返回 [6,2,4]，截止错误为 TimeoutError。

两组测试不能合称为 A+ 用例。A+ 只约束 then 互操作、异步处理器与解析过程；构造器、静态组合器、catch/finally、精确微任务、async/await 和取消不在该规范范围。项目扩展由默认测试验证。

## 实现限制

CoursePromise 使用异步 thenable 调用与微任务反应，但不是完整原生 Promise 替代品。没有完整 species、子类/静态泛型语义与宿主未处理拒绝追踪。直接解析自身会拒绝 TypeError；不检测所有外部 thenable 环，不用任意深度上限误判有限合法链。无限 thenable 仍可能消耗资源，不能当不可信代码沙箱。

delay 和 mapLimit 的信号属于协作取消，无法强制中断任意代码或回滚远程写。withDeadline 可以结束调用者等待，但工厂忽略信号时工作仍会继续。mapLimit 面向有限 iterable，将结果保存在内存，并发限制不等于每秒速率限制；失败后停止领取并等待已启动 mapper 结束。

生产优先内建 Promise 和成熟平台 API。这里用完整源码与测试学习协议，不覆盖全局 Promise，不对任意输入运行 eval。

## 官方来源

核验日 2026-12-04：[Promises A+](https://promisesaplus.com/)、[官方测试仓库](https://github.com/promises-aplus/promises-tests)、[ECMAScript Promise](https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-promise-objects)、[MDN Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise)。
