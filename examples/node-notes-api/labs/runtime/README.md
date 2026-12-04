# Node 24 引擎与 libuv 实验

从本目录运行，Node 24 LTS；本次基线 Node 24.18.0。无第三方依赖，不需要复制主项目的 `.env`，不会修改知识库数据。

```sh
node engine.mjs
node --trace-opt --trace-deopt engine.mjs
node --test runtime.test.mjs
```

引擎脚本验证编译结果、同进程缓存接纳和类型变化的语言语义。优化日志内容取决于 V8 版本、平台和反馈，出现或不出现某一条日志不作为测试断言；`node:vm` 不是恶意代码安全沙箱。

PowerShell 中比较线程池：

```powershell
$env:UV_THREADPOOL_SIZE = '1'
node pool.mjs
$env:UV_THREADPOOL_SIZE = '4'
node pool.mjs
Remove-Item Env:UV_THREADPOOL_SIZE
```

每次都启动新进程。两次固定 PBKDF2 与一次本文件读取共享 libuv 池，零毫秒定时器仍由事件循环调度。输出实际完成顺序与耗时；它们是本机观察，不是跨机器保证。测试用子进程环境隔离两种池大小，断言结果、操作完成和事件集合，不断言谁必须先完成。

这是小规模机制实验，没有外网请求、基准评分或生产吞吐结论。课程入口：`docs/view/learning/node/08-引擎与底层/`。网站读者从 Node 项目下载包内的 `labs/runtime/` 进入。
