# Node24 数据与 I/O 基础实验

独立ES modules项目，Node24标准库、零第三方依赖。对应Node路线“09-数据与IO基础”23个独立知识点，下载解压后进入含package.json的目录。

```sh
node --version
npm ci
npm test
npm run demo
npm run threads
npm run main-loop
npm run worker:messages
npm run worker:lifecycle
npm start
```

`npm test`串行17项验证真实行为：保留原8项十进制字符串直接转BigInt分、非法精度与表示拒绝、乘法与余数分摊、UTF8文件重开、流复制完整字节/不覆盖、真实HTTP路由与金额结果、坏正文/媒体类型/字节限额、Worker结果/线程编号/输入克隆隔离。新增9项验证主线程回调归属、同PID与独立模块状态、ArrayBuffer克隆/转移、未捕获异常、零退出无结果、等待任务截止、预取消与途中取消、克隆失败和独立命令自然退出。测试使用临时目录和随机端口，不触碰个人笔记或主站。

`demo`在临时目录写入、重开和流复制JSON，输出精确0.30、59.70与0.34/0.33/0.33；`threads`使用真实worker_threads计算受限整数和，普通workerData对象克隆，不共享原对象。它不把所有异步代码都称线程计算，也不声称Worker天然加速。

## 主线程与Worker文件地图

`main-loop`运行`src/main-loop.js`，先发起真实文件读取，再记录有界同步加法、微任务和文件完成反应；三处JS都在主线程，不能由回调线程编号反推底层没有其他线程。

`worker:messages`从`src/worker-message-demo.js`进入，通过`src/worker-client.js`创建`src/message-worker.js`。两边导入`src/worker-state.js`却各有计数；同一process.pid、不同threadId、独立V8/JS状态。普通note被克隆，修改Worker副本不影响主对象；独立ArrayBuffer通过transferList交出所有权，主线程原缓冲长度变零，返回字节为[10,10]。

`worker:lifecycle`运行专用一次性Worker的成功、未捕获异常、零退出无结果、实际started后取消、超时和发送克隆失败。客户端保存结果并等待exit，所有失败在finally里清理timer/监听、必要时await terminate再等待退出。测试用独立子进程确认命令自然结束，不用unref或主线程process.exit隐藏残留Worker。

这是生命周期教学，不是生产线程池。每请求新建有固定成本，更多Worker不承诺更快。Worker仍在同进程，不是child_process，也不是不可信代码沙箱。terminate不保证Worker内finally完成；关键外部事务不能依赖强制终止来回滚。完整线程池、队列容量和CPU画像见高级课程。

`start`默认监听127.0.0.1:3500，Ctrl+C退出。环境PORT可改端口，不加载任何真实key：

```powershell
Invoke-RestMethod http://127.0.0.1:3500/health
Invoke-RestMethod http://127.0.0.1:3500/api/total -Method Post -ContentType 'application/json' -Body '{"unitPrice":"19.90","quantity":3}'
```

路由GET /health和POST /api/total。总价仅接受unitPrice规范十进制字符串与quantity安全整数，返回`{data:{total:"59.70",currency:"CNY"}}`。应用只保留最多4096字节的正文内容，超限后丢弃缓存并继续排空，读到结束才返回413；这不是立即中断，也不是总接收流量或连接时长上限。坏JSON/字段400，媒体类型415，不支持方法405，未知路径404。金额内部使用BigInt分，公开JSON返回文本，不先经过浮点。Node请求和头部超时受连接检查粒度等运行机制影响，配置的5/3秒不是精确业务截止；公网场景需要另外设计严格预算与接入保护。

教学范围：人民币两位小数；超过两位直接拒绝，不偷偷舍入；分摊只支持非负金额，余数按固定顺序多一分；不实现税率、汇率、支付、账号、持久订单或公网限流。文件saveJson是基础全量保存，不是原子并发仓库；loadJson保留缺失/损坏错误，不将故障当空数据。大文件应流式处理，实验校验的小文件整体读取不适用于无限数据。

课程独立脚本可直接另存.mjs执行；引用`./src/`的例子放在本项目根目录。仓库中可运行`node verify-lessons.mjs`逐个执行09阶段所有js代码块，独立下载包不含Markdown时无需执行该作者校验。
