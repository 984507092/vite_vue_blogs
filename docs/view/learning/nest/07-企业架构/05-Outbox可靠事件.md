---
title: "Outbox：业务提交与可靠投递之间的桥"
description: "通过完整实验理解Outbox的机制、失败与验收。"
track: "NestJS"
stage: "07-企业架构"
order: 39
date: 2026-12-04
sources:
  - https://microservices.io/patterns/data/transactional-outbox.html
---

# Outbox：业务提交与可靠投递之间的桥

<MechanismDiagram id="backend-outbox-delivery" title="Outbox：把待发事件和业务行一起提交" />

**读图：** 左列在一个数据库事务里同时写业务与 outbox，提交后由独立投递器读取待发事件。右列消费者处理后返回确认，投递器再标记已发送。虚线是发送成功但标记前崩溃导致的重复投递；eventId 必须保持不变。Outbox 缩小丢消息缝隙，不提供跨所有资源的恰好一次；消费去重和业务效果应在可控原子边界内共同完成。

## 目标与前置

前置数据库事务和队列。本课解决业务写成功但消息没发出的缝隙，不把本地事件当可靠通知。创建文章后要索引或发通知，先提交再发消息可能在中间崩溃，先发再提交又可能消费不存在数据。普通数据库事务控制不了另一个消息系统，Outbox把待投递事件和业务行放在同一数据库事务提交。

## 可运行的本地投递实验

保存outbox-lab.mjs，用Node24内置SQLite，不需新包：

```js
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
const database=new DatabaseSync(':memory:');
database.exec(`
  CREATE TABLE articles(id TEXT PRIMARY KEY,title TEXT);
  CREATE TABLE outbox(id TEXT PRIMARY KEY,payload TEXT,sent INTEGER DEFAULT 0);
  CREATE TABLE inbox(id TEXT PRIMARY KEY);
`);
const eventId=randomUUID();
database.exec('BEGIN');
try{
  database.prepare('INSERT INTO articles VALUES(?,?)').run('a','Outbox');
  database.prepare('INSERT INTO outbox(id,payload) VALUES(?,?)')
    .run(eventId,JSON.stringify({type:'ArticleCreated',id:'a'}));
  database.exec('COMMIT');
}catch(error){database.exec('ROLLBACK');throw error;}
let effects=0;
function consume(event){
  const inserted=database.prepare('INSERT OR IGNORE INTO inbox(id) VALUES(?)').run(event.id);
  if(inserted.changes===1)effects+=1;
}
const pending=database.prepare('SELECT * FROM outbox WHERE sent=0').all();
for(const event of pending){
  consume(event);
  consume(event);
  database.prepare('UPDATE outbox SET sent=1 WHERE id=?').run(event.id);
}
assert.equal(effects,1);
console.log('重复交付但业务效果一次',effects);
database.close();
```

node运行输出一次效果。此例同进程模拟投递与消费，不是已接消息中间件；它把核心机制做成可观察实验。业务和待发事件共同提交，消费端用事件标识去重，故意重复投递仍只有一次效果。

## 为什么仍然可能重复

投递器发送成功后、标记已发送之前崩溃，下次会再发。Outbox不保证消息恰好一次，消费者必须幂等；发送标记先写又可能丢消息，所以通常允许重复并处理。事件标识稳定，不在每次重试重新生成，否则去重失效。

示例inbox插入和effects只在内存，真实业务需要把去重记录与消费副作用放同一数据库事务。如果副作用是外部邮件或支付，还需供应商幂等能力或专门协调，不能靠本地表自动撤销。严格说明范围，避免把一个模式名当万能事务。

## 投递器的运行设计

扫描未发送行，受限批量认领，发送，成功标记，失败记录次数和下次时间。多个投递器需避免同时认领，可用数据库锁、租约或条件更新，具体依数据库实现。网络调用不要长期占业务事务锁，认领与发送阶段分开并设计租约过期。

事件内容含版本、类型、实体标识和必要快照，不把全部用户正文或秘密无条件发出。顺序若重要，按聚合版本或分区键处理；全局严格顺序成本很高，需求必须明确。清理已发送事件有保留政策，不无限增长。

## 失败、监控与恢复

关注最老未发年龄、失败次数、积压和重复消费，而不只看进程健康。永久坏事件进入人工可处理状态，修复后重投仍用同事件标识。删除积压让指标归零不是恢复，可能丢业务通知。版本变化消费者要兼容旧事件，不能只部署新结构后遗忘存量。

## 练习与验收

在发送后标记前故意抛错，重跑应重复交付但不重复业务；在业务插入后事件插入前抛错，两者都回滚。再设计多投递器认领策略并指出尚未实现的部分。

验收能解释原子写、至少一次、消费幂等和积压恢复，知道本地EventEmitter、队列和Outbox分别解决什么。Nest中用provider组织投递器与仓库，Redis基础设施另课接入，不把框架注入当可靠性证明。

## 消费幂等要和业务效果共同提交

示例去重表插入与计数用于观察，正式消费者若先记已处理再执行，执行失败会丢效果；若先执行再记又会重复。将两者放同一数据库事务，或利用外部系统幂等接口，才有明确保证。跨不同资源仍存在缝隙，需要按副作用单独设计。

事件版本让旧消费者能识别结构，未知版本受控失败并保留待处理，不直接丢弃。投递顺序若按聚合要求，事件带版本，消费者检测缺口；全局排序不是默认需求，成本要有理由。

练习让消费者在去重后、效果前失败，观察错误策略会怎样；再改成事务，证明重新投递仍能完成。验收不仅确认消息没丢，还确认重复与崩溃不会破坏业务不变量。

## 继续学习

[上一课](../07-企业架构/04-Clean依赖倒置.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../07-企业架构/06-Saga补偿流程.md)

