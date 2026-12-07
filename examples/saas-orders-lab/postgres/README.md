# PostgreSQL / Redis 选学环境

三栈主项目用 SQLite 验证 HTTP 与本地原子性；本目录提供 PostgreSQL 17 参考 DDL。`schema.sql` 是新库初始化材料，不是存量迁移，勿在业务数据库执行。Redis 不决定订单或库存真相。

PowerShell 在本目录执行：

```powershell
$env:ORDERS_PG_PASSWORD = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
docker compose up -d
docker compose exec -T postgres psql -U orders -d orders -v ON_ERROR_STOP=1 -f /schema.sql
docker compose exec -T redis redis-cli PING
```

宿主连接 PostgreSQL `127.0.0.1:55439`，Redis `127.0.0.1:56389`，仅绑定回环。密码存于当前终端环境，重启环境需保存于自己的安全配置；不要提交。端口冲突先更改本文件及 compose；不要停止别人的数据库。

表设计包含租户复合外键、订单价格快照、库存预留、支付事件与实际扣款去重、退款、发货、幂等、审计和 Outbox/inbox。没有替应用实现整个状态机或 RLS；脚本末尾只有一张表的 RLS 教学片段。退款表用复合外键绑定同租户、同订单的扣款，仍需在扣款行锁下检查成功和处理中退款的累计金额。

学习顺序：读课程06表设计 → 07事务/状态 → 两个psql会话复现并发 → 08缓存/MQ。实际构建验收会区分是否启动过本选学环境；仅有脚本不代表真实 PostgreSQL、Redis 或 RabbitMQ 集成通过。Compose 不含消息代理、支付方或身份提供方。

```powershell
docker compose stop
```

停止会保留命名卷，重新启动可以继续观察。不要为清理练习而删除已有用户卷。
