---
title: "Clean Architecture：用端口隔离框架与数据库"
description: "从机制、完整实验与失败验收学习Clean Architecture。"
track: "NestJS"
stage: "07-企业架构"
order: 38
date: 2026-12-04
sources:
  - https://docs.nestjs.com/fundamentals/custom-providers.md
---

# Clean Architecture：用端口隔离框架与数据库

<MechanismDiagram id="backend-layer-dependency" title="分层与依赖倒置：运行调用向外，源码规则指向核心" />

**读图：** 左列实线沿一次运行调用：协议层取得受控输入，用例执行规则，再通过仓库或模型端口调用外部适配器。右列虚线是源码依赖：适配器实现核心定义的小端口，核心不导入 HTTP、ORM 或供应商 SDK。两种箭头含义不同，不能从函数实际调用了数据库就断言依赖倒置失效。组合根选择实现，事务、失败及授权仍须在契约中明确。

## 学习目标

前置DI和DDD。清晰架构关注依赖方向：核心规则不认识HTTP、ORM和供应商协议，外部适配器实现核心需要的能力，入口把它们组装。它与DDD相关但不同，前者组织依赖，后者建模业务语言与不变量；可以单独使用，不必一次引入所有模式。

个人笔记的创建用例需要保存能力，不需要知道JSON临时文件或SQLite语法；AI聊天需要模型流，不需要知道Authorization头。把这些能力表达为小端口，测试可换内存实现，真实适配器另测。抽象减少传播，不消灭存储语义差异，换数据库仍需迁移和事务验证。

## 可运行端口实验

保存clean-lab.mjs：

```js
import assert from 'node:assert/strict';
class CreateArticle{
  constructor(repository){this.repository=repository;}
  async execute(ownerId,title){
    const normalized=title.trim();
    if(!normalized)throw new Error('标题必需');
    return this.repository.save({ownerId,title:normalized});
  }
}
const rows=[];
const memoryRepository={
  async save(input){const row={id:String(rows.length+1),...input};rows.push(row);return {...row};}
};
const useCase=new CreateArticle(memoryRepository);
assert.deepEqual(await useCase.execute('alice','  学习  '),{
  id:'1',ownerId:'alice',title:'学习'
});
await assert.rejects(()=>useCase.execute('alice',' '),/标题/);
console.log('用例不依赖HTTP和数据库');
```

node运行通过。这里内存仓库只供用例规则测试，不能据此证明持久化。真实文件或Prisma适配器实现save并有独立契约测试；Controller只提取可信owner与DTO，再调用execute。

## 依赖方向不是调用方向

用例运行时调用仓库，但源码依赖的是核心定义的端口，外层实现依赖核心契约。入口知道两者并组装，核心不导入具体数据库。这称依赖倒置，不是给每个类都加一个空接口。端口应由消费者需求决定，过宽会泄露所有基础设施能力。

Nest使用Symbol令牌实现运行时注入，TypeScript接口在编译后消失。领域类保持普通类，应用服务可由工厂构造或注入包装，控制器与数据库适配器在外层。不要在领域实体上堆HTTP和ORM装饰器后仍宣称完全独立。

## 错误与事务边界

用例返回业务结果或抛领域错误，HTTP适配器转换状态，后台消费者转换任务终态。仓库不能直接response.end，用例不能知道某个供应商HTTP码。事务也需明确端口或工作单元，不让每个仓库独立提交破坏跨写入不变量。

抽象错误不能丢因果，内部保留原因，公开适配器脱敏。接口若写save却不说明是否持久提交，调用方仍会误用；契约包含失败、原子与并发范围，而不是只有方法签名。

## 什么时候不需要更多层

简单CRUD没有复杂规则时，控制器、服务、仓库足够。新增层应隔离真实变化或能力，而不是把同一个对象原样转发五次。代码可读、测试有用、依赖图清楚，比严格套某张圆圈图重要。架构是减少未来改动成本，不是证明技术名称齐全。

## 练习与验收

将memoryRepository换成一个故障适配器，核心用例不改仍传播失败；再接原笔记仓库，做真实重开测试。画源码依赖箭头，核心不能指向Nest、SQL或浏览器。若测试业务必须启动整个应用，检查是否有外围泄漏。

验收能解释端口、适配器、组装点、错误映射和事务范围，指出内存测试与真实集成各自证据。依赖倒置让变化可控，不保证任意替换零成本。

## 映射不是无意义重复

数据库列、领域对象和HTTP返回可能字段相似，但权限、命名与生命周期不同。显式映射能避免内部状态和密码泄露，也让数据库重构不直接破坏消费者。重复若有明确边界目的可以接受，机械追求所有层共用一个实体反而增加耦合。

用例入口接收已经建立的可信主体与业务输入，仍保护关键不变量；HTTP校验可以提前给友好错误，但队列和命令行调用不能绕过领域规则。错误映射在外层，核心不硬编码状态码。

练习把同一创建用例从HTTP和命令行两个入口调用，数据库适配器不变；再换内存适配测试规则。验收指出哪些重复是边界映射，哪些只是一行转发可删除，用实际变化成本评价架构。

## 继续学习

[上一课](../07-企业架构/03-DDD领域模型.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../07-企业架构/05-Outbox可靠事件.md)

