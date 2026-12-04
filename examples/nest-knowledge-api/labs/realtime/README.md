# Nest WebSocket 与定时器独立实验

```sh
npm ci
npm test
```

两个真实运行测试：Socket.IO客户端经WebSocket传输连接Gateway、发送echo并收到echo-result；ScheduleModule启动Interval，app.close后计数停止。两课分别解释两种机制，此目录只是共享一套独立锁定的Nest依赖，未将定时器说成WebSocket功能。

固定本地教学token只用于观察握手认证，不能公开生产。Socket.IO协议不等于原生WebSocket，客户端必须匹配。定时器是进程内调度，多实例会各执行一次，缺少分布式唯一执行、持久补跑和业务幂等，不能当可靠任务队列。
