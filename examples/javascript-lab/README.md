# JavaScript 学习实验室

Node.js 22+，原生ESM，无第三方依赖。源码供课程逐层阅读，手写工具明确是教学实现，不替代语言内建或成熟框架。

```powershell
node --version
npm test
npm start
```

浏览器打开终端显示的本机8787端口，完成添加、切换完成、删除、全部/完成路由与刷新保留。用户内容通过textContent显示，避免当HTML执行。本地存储读写失败有可见反馈。

## 源码对应

- `src/promise.mjs`：异步then、值传播、thenable同化、all/finally；thenable的then调用与深链采用使用同步递归，与原生规范任务调度有差异。未实现原生全部静态方法、species、拒绝追踪与任意恶意thenable隔离。
- `src/clone.mjs`：循环引用、共享身份、普通对象描述符、Map/Set/Date/RegExp和缓冲；不克隆DOM、自定义私有实例、弱集合或Promise。
- `src/emitter.mjs`：on/off/once和快照分发；同步监听错误向调用方传播。
- `src/reactive.mjs`：对象属性get/set、分支依赖清理与stop；未实现删除、遍历、数组长度、集合与完整调度。
- `src/store.mjs`：不可变快照、受限动作与订阅；界面使用它管理笔记。
- `src/request.mjs`：JSON、HTTP错误、超时、取消和流式大小限制，无隐式写请求重试。
- `src/router.mjs`：hash匹配、未知页和清理。
- `lessons/`：ESM实时绑定、CommonJS缓存、循环依赖与动态import的多文件实验；可直接运行各目录入口，也由Node测试验证。

测试覆盖状态、异步顺序、自解析循环、thenable一次结算、克隆身份、递归事件、响应式分支、store不可变性、请求失败与取消、路由清理。浏览器交互仍需实际操作验证，Node测试不冒充视觉或持久化验收。

服务只监听127.0.0.1，固定只读web/src资源。没有登录或后端数据权限；界面筛选不是安全鉴权。发布前排除node_modules、缓存、密钥和运行日志。
