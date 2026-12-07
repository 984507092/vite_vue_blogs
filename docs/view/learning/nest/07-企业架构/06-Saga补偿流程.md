---
title: "Saga：跨服务步骤与可恢复补偿"
description: "通过完整实验理解Saga的机制、失败与验收。"
track: "NestJS"
stage: "07-企业架构"
order: 40
date: 2026-12-04
sources:
  - https://microservices.io/patterns/data/saga.html
---

# Saga：跨服务步骤与可恢复补偿

<MechanismDiagram id="backend-saga-compensation" title="Saga：已提交步骤失败后执行可恢复补偿" />

**读图：** 左列依次提交各个本地步骤并持久记录完成位置。后一步失败时进入右列，按业务依赖补偿已成功步骤，并记录每项补偿的结果；补偿失败留在待恢复状态，不能伪装整个流程已取消。虚线是带原操作身份的有限恢复尝试。已经发出的邮件等事实不能被物理抹掉，退款也不是让支付从未发生；只有业务定义的可补偿语义才适合这种流程。

## 学习目标

前置事务、幂等与Outbox。Saga协调多个独立提交的业务步骤，失败时执行补偿或继续恢复。它不是一个跨所有数据库的大事务，也不保证补偿等于回到物理上完全没发生。取消预留、退还额度、撤销任务是新的业务动作，需要自己的幂等与失败处理。

例如资料导出先预留额度，再创建导出任务，最后扣结算。任务创建失败要释放预留；释放本身也可能失败，需要持久状态和重试。不要在内存catch里调用一次补偿就宣称完整分布式事务。

## 可运行的编排实验

保存saga-lab.mjs：

```js
import assert from 'node:assert/strict';
const state={credit:10,reserved:false,status:'new',steps:[]};
async function reserve(){
  if(state.reserved)return;
  if(state.credit<3)throw new Error('额度不足');
  state.credit-=3;state.reserved=true;state.steps.push('reserved');
}
async function release(){
  if(!state.reserved)return;
  state.credit+=3;state.reserved=false;state.steps.push('released');
}
async function run(failExport){
  state.status='running';
  try{
    await reserve();
    if(failExport)throw new Error('导出失败');
    state.steps.push('exported');
    state.status='completed';
  }catch(error){
    state.status='compensating';
    await release();
    state.status='compensated';
  }
}
await run(true);
await release();
assert.equal(state.credit,10);
assert.equal(state.status,'compensated');
console.log(state);
```

node运行额度恢复且重复release不再增加。这里内存仅演示状态转换，崩溃会丢，不能用于真实扣费。正式实现要把Saga标识、步骤状态、命令标识和补偿进度持久化，并通过可靠消息或受控调用推进。

## 编排与协同

编排器显式决定下一步，流程可见、易观察，但需管理状态与版本；事件协同由服务对事件反应，耦合形式更分散，长流程难追踪。选择取决于业务复杂度，不是某种总更先进。无论哪种，都需要稳定业务标识与重复消息处理。

每步命令带幂等键，超时后先确认实际结果，不能直接假设失败再补偿。远端可能已经成功但响应丢失，盲目释放会和后来成功动作冲突。步骤状态至少区分待执行、执行中、成功、失败与结果未知，结果未知需要查询或人工策略。

## 补偿不是数据库回滚

发送邮件无法真正收回，已交付文件可能被下载，退款可能有手续费和时间。业务要定义可接受补偿与不可逆转点，必要时先做可撤销预留，最后才不可逆提交。用户界面显示处理中、补偿中和需人工处理，不把最终一致写成瞬时成功。

补偿也要有限重试、退避和告警，失败不能悄悄结束为已恢复。不同步骤反向顺序通常合理，但有依赖例外，按业务定义。流程升级后旧实例仍按原版本恢复，不能部署新代码就遗忘旧状态。

## Nest组织与测试

编排服务只依赖步骤端口，数据库仓库保存状态，队列消费者推进，外部适配器负责网络协议。不要让Controller等待整个长流程，也不要在一个数据库事务里锁着等待所有服务。Outbox可靠发命令，Saga决定业务步骤，二者不同且可组合。

测试每个步骤前后崩溃、重复命令、超时未知和补偿失败，断言最终业务不变量。内存成功实验只教机制，真实系统还需多进程与持久恢复演练。

## 练习与验收

给导出后增加通知，声明通知失败是否应退款；给release制造第一次失败，状态应停在补偿待重试而非假成功。写出不可逆点与人工操作说明。验收能区别原子事务、Outbox可靠投递和Saga业务补偿，不用一个“分布式事务”词遮住实际语义。

## 状态持久化是恢复的依据

编排器重启后需要知道哪个步骤已成功、哪个结果未知、下个补偿是什么。只在内存数组记录步骤，崩溃后无法安全判断；正式仓库保存Saga版本与命令标识，每次推进使用条件更新，避免两个工作者同时执行。可靠投递与业务状态共同设计。

补偿成功不一定等于原始状态完全相同，用户可能已经收到通知或看到临时资料。产品需要解释处理中与补偿结果，审计保留事实而非抹掉历史。人工处理也有明确权限和幂等入口，不让维护者直接改任意表。

练习为实验设计一张状态表和重启恢复算法，逐个故障点写下一步，尤其远端已执行但响应丢失。若没有实现持久恢复，报告标模拟机制，不能把一次catch成功叫生产Saga。

## 继续学习

[上一课](../07-企业架构/05-Outbox可靠事件.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../07-企业架构/07-SaaS租户隔离.md)

