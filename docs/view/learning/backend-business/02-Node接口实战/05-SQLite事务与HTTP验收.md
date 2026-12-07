---
title: "SQLite 事务与 HTTP 验收：订单、库存和事件一起提交"
description: "以多租户订单真实接口掌握SQLite 事务与 HTTP 验收，含可运行实验、失败对照和验收。"
track: "backend-business"
stage: "02-Node接口实战"
order: 5
date: 2026-12-07
sources:
  - https://nodejs.org/docs/latest-v24.x/api/sqlite.html
  - https://nodejs.org/docs/latest-v24.x/api/test.html
  - https://nodejs.org/docs/latest-v24.x/api/worker_threads.html
---

# SQLite 事务与 HTTP 验收：订单、库存和事件一起提交

<MechanismDiagram id="saas-create-snapshot-transaction" title="创建订单与幂等快照的事务" />

**读图：** 合法输入先被规范化并计算hash，取得写事务后按tenant、subject、operation和key查询幂等记录。相同hash走右侧分支，原创建快照经事务结束后以200返回；新键沿左列扣库存并写订单、快照及事件，提交后201。异hash或写入错误走回滚出口，不能留下孤立幂等记录。付款或取消不会改写原创建快照，最新状态必须查询详情。

本课目标是用可重复的故障与并发实验确认业务不变量，而不是只观察一次POST成功。前置是输入、权限与资源范围。代码在 `shared/domain.cjs`、`test/domain.test.cjs`、`test/http.test.cjs`，运行命令为实验包根目录 `npm test`。它先编译Nest，再以单测试worker运行Node与Nest真实HTTP；领域中的SQLite竞争实验另显式创建三个Worker连接，专门验证数据库边界。

## 为什么订单成功必须是一组写入成功

创建需要扣库存、插订单、记录幂等键、写审计和outbox。如果订单插入成功而库存扣减失败，可能卖出没有预占的商品；反之扣库存成功而订单失败，会出现无法解释的库存丢失。把这些动作放进同一事务，提交前其他连接不能把半成品当成功，任一步抛错则回滚所有修改。

项目使用 `BEGIN IMMEDIATE`，在读取幂等记录和库存前取得写事务。库存更新还带 `stock>=quantity` 条件，检查受影响行数必须为1；这使业务约束直接落在数据库写条件上，而不是相信事务前读取的旧值。SQLite的CHECK约束保持stock非负，唯一键约束保持幂等作用域不重复。应用逻辑、条件更新与约束共同承担不变量，缺一层仍要重新评估并发结果。

当前 `DatabaseSync` 的事务回调全程同步，没有跨网络await。不能在持有写锁时请求真实支付网关：网关可能慢、超时或执行成功但响应丢失，数据库又无法回滚外部扣款。正确边界是先提交本地事实和事件意图，再由独立机制处理外部交互。项目outbox只是pending记录，没有真实消息投递程序，不代表消费者已经收到通知。

## 版本与状态机的双重约束

订单初始version为1。受信付款后为2，仓管发货为3，本人收货为4。每条命令必须提交自己刚看到的expectedVersion；版本不相同就409，请重新读取后判断业务意图，而不是自动用最新版本覆盖。from状态也要合法，即使版本相同，待付款订单不能发货、已付款订单不能按本项目规则直接取消。

取消把pending_payment改为cancelled并释放预占库存，两个动作在同一事务。重复取消因为状态已改变而409，不会再释放一遍。收到取消后的成功款时，订单保持cancelled，paymentStatus变成refund_pending，并写退款请求事件；这防止晚到消息把已释放的库存订单重新打开。真实退款未接入，读者应把这个状态理解为补偿待办，不能当退款已完成。

支付去重有两层：eventId防同一回调重复，paymentId防支付方以新事件ID重发同一笔支付。金额必须等于服务器订单total。当前教学实现拒绝同一订单第二个不同支付编号，真实多付需要退款或对账策略；不能默默当第二笔钱不存在。支付方法只给本机管理员fixture与测试调用，普通HTTP没有paid路由。

## 完整实验：提交前故障会留下什么

把下面JS保存为 `lesson.cjs` 运行 `node lesson.cjs`。`beforeCommit` 是创建领域对象时注入的测试能力，请求体和HTTP参数无法控制它。

```js
const assert = require('node:assert/strict');
const { createDomain } = require('./shared/domain.cjs');
let breakCommit = true;
const domain = createDomain(':memory:', {
  beforeCommit() { if (breakCommit) throw new Error('simulated disk/business failure'); }
});
const buyer = domain.resolvePrincipal('buyer-a', 'tenant-a');
const input = { items: [{ skuId: 'sku-1', quantity: 1 }] };
try {
  assert.throws(() => domain.create(buyer, input, 'recover'), /simulated/);
  const rolledBack = domain.inspect('tenant-a');
  console.log(rolledBack.stock, rolledBack.orders, rolledBack.idempotency,
    rolledBack.audit.length, rolledBack.outbox.length);
  breakCommit = false;
  const order = domain.create(buyer, input, 'recover');
  console.log(order.status, order.version, domain.inspect('tenant-a').stock);
} finally { domain.close(); }
```

第一行应为 `2 0 0 0 0`，证明库存、订单、幂等、审计和事件全部回滚；第二行为 `pending_payment 1 1`，证明原键在失败后可重试，未留下幽灵幂等记录。测试还分别对取消和支付注入故障，检查状态、补库存及支付事件都没有半提交。只断言抛出错误不能证明回滚，必须重新读取可观察状态。

## HTTP成功之外还要证明什么

HTTP测试用随机端口启动真实服务器，发送缺失、过期和篡改token；分别检查tenant、owner、role、schema、限额、幂等、版本与非法状态。三个并发POST抢两件库存，结果应是两次201和一次409。单个JS线程中的同步数据库调用会序列化处理，不能据此证明多进程竞争；因此领域测试另启动三个Worker，每个独立打开同一文件，最终仍只有两张订单、库存零。

SQLite启用WAL与五秒busy_timeout，只表示本机多连接读写模型，不是PostgreSQL行锁验收。写入吞吐仍受单写入者与同步JS调用限制，未进行负载或故障切主测试。生产部署应迁移、备份、监控并测试数据库真实隔离级别；可选PG/Redis材料不能自动改变本例实际使用的SQLite。

幂等response_json快照与订单同事务持久化，重启仍可重放首次响应。早期开发数据库若空表缺列可安全升级；若已有幂等数据却从未保存快照，程序拒绝启动并要求保留旧文件、使用新ORDERS_DB，不伪造历史。测试覆盖空表补列、正常重启及不兼容旧记录拒绝。

## 提交与回滚真正发生的位置

事务封装是同步边界：work完成后再运行测试故障钩子，然后COMMIT；任何异常先ROLLBACK，再原样向HTTP层传播。回滚不能由异常Filter代劳。本项目不允许把Promise返回值或网络await塞进work，否则它会在异步动作结束前提交。

```js
// source: shared/domain.cjs
  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try { const result = work(); options.beforeCommit?.(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }
```

## 练习与验收

运行 `npm test`，在结果中分别找到HTTP、独立连接库存竞争和故障回滚证据。再保持Node服务运行，执行README中创建、管理员付款、仓管发货、买家收货流程；`npm run demo` 可自动做同样链路，每次新订单消耗一件fixture库存。最后用一张表列出每个失败是否允许原样重试、是否要保留幂等键、是否必须先刷新版本。通过本课后进入[Nest模块与DI](../03-NestJS接口实战/01-Module与DI共享领域.md)，观察框架如何复用同一领域保证。


---

[本阶段索引](./index.md) · [课程总览](../index.md) · [上一课](./04-路由权限与资源归属.md) · [下一阶段：NestJS接口](../03-NestJS接口实战/index.md)

