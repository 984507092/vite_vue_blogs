---
title: "HTTP 集成测试"
description: "用随机端口和临时目录验证真实请求、文件与生命周期。"
track: "Node.js"
stage: "03-工程化"
order: 16
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/test.html
---

# HTTP 集成测试

## 目标与前置

单测通过不代表 POST 真正调用了校验，也不证明磁盘写成功才返回 201。本课使用真实 HTTP 和临时文件验证模块合作。先从路线总览下载项目，解压进入 package.json 所在目录并 npm ci。

测试不应要求你先手工启动 3100；使用端口 0 让系统分配空闲端口。临时目录不污染个人数据，after 钩子即使断言失败也负责清理。

## 完整可运行测试

保存 test/walkthrough.test.js：

```js
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createNotesServer } from '../src/app.js';
import { NoteStore } from '../src/store.js';

test('创建后列表可读', async context => {
  const directory = await mkdtemp(join(tmpdir(),'lesson-'));
  const file = join(directory,'notes.json');
  const store = await NoteStore.open(file);
  const server = createNotesServer({store,logger:()=>{}});
  context.after(async () => {
    await new Promise(resolve=>server.close(resolve));
    await store.flush();
    await rm(directory,{recursive:true,force:true});
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const created = await fetch(base+'/api/notes',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({title:'集成测试'})
  });
  assert.equal(created.status,201);
  await created.json();
  const list = await (await fetch(base+'/api/notes')).json();
  assert.equal(list.total,1);
  assert.equal(list.data[0].title,'集成测试');
  const reopened = await NoteStore.open(file);
  assert.equal((await reopened.list({page:1,limit:20,q:'',tag:''})).total,1);
});
```

运行 `node --test --test-concurrency=1 test/walkthrough.test.js`，应通过且自动退出。重新 open 同一文件，是比只检查内存更直接的重启读取证据。自动测试使用临时目录，因此 total 可以确切断言 1。

## 练习与排查

使用创建结果的 id 发 PATCH，再 DELETE 断言 204，之后 GET 断言 404。加入坏 JSON 应 400 的场景。每次响应都消费正文，服务完成后关闭，再删除文件，避免连接或句柄悬挂。

如果测试不退出，查 server.close 和遗留计时器；Windows 删除目录失败，先确认数据库或文件句柄已释放。验收是无需人工服务、连续跑两次互不污染、HTTP 与重开文件的结果一致。不要用 mock writeFile 的调用次数证明磁盘持久化。

## 为什么真实请求能抓住单测之外的错误

校验函数正确，不代表路由实际调用它；仓库能保存，不代表响应等待提交；错误类型有状态，不代表HTTP转换正确。集成测试穿过请求解析、路由、验证、业务、存储和响应，观察客户端真实得到的结果。它不是为了重复框架自己的测试，而是验证你把各部分接对了。

测试应用工厂与生产入口分开，避免导入时自动监听固定端口或读取真实环境。测试传临时资源和静默日志，应用逻辑保持同一套。不要另外写一个只供测试的简化服务器，否则测试通过可能完全没有覆盖实际运行路径。随机端口由系统分配，等待监听事件后再发请求，不能靠固定睡眠猜启动完成。

响应体要消费。只检查状态不读正文，可能留下连接资源，也漏掉包装、字段和中文编码错误。删除无正文则不要解析，普通成功和错误都应检查内容类型与必要结构。使用真实客户端还能暴露大小写、查询编码、重复参数和媒体类型等边界。

## 持久化证据必须跨过内存

同一进程创建后立即读取，可能只是读到了内存快照，即使文件从未写入也能通过。重新打开同一文件或真正关闭再创建服务，能验证磁盘状态。数据库也同理，检查模拟对象里有数据不等于迁移、事务和重启都有效。测试名称应准确描述使用的存储，不把内存库写成磁盘验收。

并发写测试需要多个请求真实重叠，然后重开统计。若先等待每次创建完成再发下一次，只验证串行功能，无法抓住旧快照覆盖。运行器单工作者不阻止测试内部并发，因此可以控制资源同时仍测试竞争。期望条数由独立样本手算，不从同一内存数组读取当作正确答案。

## 失败路径怎样建立独立场景

坏JSON、错误媒体类型、超限字节、未知字段、未知路径和不支持方法都应有明确状态。每个场景使用最小输入，让失败原因唯一；如果一个请求同时无权限又坏正文，得到认证失败不能证明正文校验有效。先满足其他前置，再单独破坏要测试的边界。

系统故障可通过受控临时资源制造，例如损坏文件或审计触发器拒绝，不需要随机断电或破坏真实目录。断言不仅是失败状态，还要检查没有部分业务写入、原数据保留、后续合法操作可继续。错误响应脱敏与日志关联也属于跨层行为，可在这里验证。

## 清理是测试的一部分

应用拥有服务器与仓库，测试拥有临时目录。顺序应先结束请求、关闭服务器、等待写入、关闭句柄，再删目录。Windows通常更严格地拒绝删除仍打开的文件，这能暴露生命周期遗漏；不要忽略清理错误让测试显示绿色，同时留下后台进程和隐私数据。

清理钩子应尽早注册，确保中间断言失败仍执行。重启测试可能创建多个应用，使用集合跟踪，逐个关闭后再删除共享目录；不应一个钩子先删库、另一个才关闭重开实例。测试进程不退出时优先查活动句柄，而不是直接强制终止掩盖遗漏。

## 调试与验收练习

先只运行一个失败用例，查看状态、响应正文和关联日志；修复后运行完整独立项目测试，确认没有破坏邻近行为。不要为一个失败反复重跑全站构建，也不要修改无关项目。测试证据记录当前命令、退出码和用例范围，历史结果不覆盖后来源码变化。

练习把HTTP创建后重开读取、并发创建、损坏启动和删除后404串成独立测试，每项使用自己的临时目录。验收无需手工服务、连续运行无污染、失败能定位、进程自然结束。理解这些条件，才知道“端到端通过”究竟覆盖到哪里。

## 继续学习

[本阶段导航](./index.md)

[上一课](../03-工程化/03-node-test单元测试.md) · [路线索引](../index.md) · [下一课](../03-工程化/05-结构化日志与安全.md)

