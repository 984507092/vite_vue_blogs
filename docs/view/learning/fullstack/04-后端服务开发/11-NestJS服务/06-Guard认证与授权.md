---
title: "Guard 认证与授权"
description: "在请求入口建立可信 actor，并用资源归属查询完成逐项授权。"
track: fullstack
stage: "04-后端服务开发"
order: 6
date: 2026-12-07
sources:
  - https://docs.nestjs.com/guards
  - https://docs.nestjs.com/security/authentication
  - https://docs.nestjs.com/security/authorization
---

# Guard 认证与授权

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

<MechanismDiagram id="nest-resource-authorization" title="授权链：可信主体、动作策略与资源范围同时成立" />

**读图：** 请求先验证凭证得到可信主体，再确认当前租户成员关系和动作策略；查询时继续把 owner 或 tenant 条件带入数据库。右列拒绝出口分别代表身份无效、动作禁止或资源不在授权范围。箭头表示授权证据的建立顺序，不把客户端 ownerId、角色头或猜到资源 ID 当证据。RBAC 给动作权限，ABAC 还可检查资源状态和关系，缓存与后台任务也必须保留同一范围。

认证回答“请求来自谁”，授权回答“这个身份能否操作此资源”。Guard 位于处理器执行之前，适合验证身份和声明式能力；具体任务归属仍须进入查询。前置是能够识别 DTO 与业务规则的差别。前端隐藏按钮不能替代服务端授权，客户端传来的 owner 也不能成为可信身份。

## 用教学身份观察请求入口

完整项目从环境变量把两个不同 Bearer Token 映射成 alice 与 bob，只用于学习身份传播，并没有注册、密码、刷新或撤销机制。下面是只读 Guard 实验，在副本替换 `src/main.ts`。启动前设置 `DEMO_TOKEN_ALICE`，构建再执行 `node dist/main.js`。它返回固定示例数据，不是最终持久化服务。

~~~typescript
import 'reflect-metadata';
import { CanActivate, Controller, ExecutionContext, Get, Injectable, Module,
  NotFoundException, Param, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { Request } from 'express';

type ActorRequest = Request & { actor: string };
const token = process.env.DEMO_TOKEN_ALICE;
if (!token || /\s/.test(token)) throw new Error('Set DEMO_TOKEN_ALICE');

@Injectable()
class DemoGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<ActorRequest>();
    if (request.headers.authorization !== `Bearer ${token}`) {
      throw new UnauthorizedException();
    }
    request.actor = 'alice';
    return true;
  }
}
@Controller('tasks')
@UseGuards(DemoGuard)
class TasksController {
  @Get(':id')
  read(@Req() request: ActorRequest, @Param('id') id: string) {
    const task = { id: 'lesson-1', owner: 'alice', title: 'Read guards' };
    if (task.id !== id || task.owner !== request.actor) throw new NotFoundException();
    return { task };
  }
}
@Module({ controllers: [TasksController], providers: [DemoGuard] })
class AppModule {}
async function main() {
  const app = await NestFactory.create(AppModule);
  await app.listen(3201, '127.0.0.1');
}
void main();
~~~

请求 `http://127.0.0.1:3201/tasks/lesson-1`，没有 Authorization 时预期 401；带配置好的 Bearer 值时预期 200；换成其他 id 预期 404。身份由 Guard 写入请求，控制器只消费已经建立的 actor，不从 JSON 再读取另一个“当前用户”。

## 入口通过以后仍要授权

角色检查适合判断管理员是否能进入管理端，但拥有普通用户角色并不代表能读取任意任务。完整项目的读取 SQL 包含 `WHERE owner = ?`，更新同时包含 id、owner 和 version。把过滤留到“先查全表再在 Controller 判断”，会扩大泄漏与漏检的机会。

对不存在和不属于当前身份的任务统一返回 404，可避免直接暴露其他用户任务是否存在。没有身份则返回 401；已经认证却缺某项明确能力通常是 403。这里选用 404 是资源可见性契约，不能把所有错误一律伪装成找不到。

完整服务要求两个 Token 非空、无空白且不同；否则启动失败。若相同字符串同时映射两个用户，任何 if 顺序都只能选中一个身份，表面有两个账号却无法验证隔离。Token 不写进 URL、数据库任务字段或日志，健康检查单独公开，避免为了探针而绕过所有业务路由。

Guard 的返回值也有含义：返回 true 才继续执行，返回 false 通常会表现为禁止访问；缺失凭证应明确抛出未认证异常，才能保持四零一语义。异步身份校验可以返回 Promise，但外部身份服务的超时、故障与真正无权限要分开表达。不要因为身份依赖失败就给请求补上匿名默认用户，那会改变数据归属并掩盖实际故障。

## 练习与验收

恢复完整项目后，用 alice 创建任务，再让 bob PATCH 同一 id，断言 404，且 alice 的版本仍为一。让 bob 用相同幂等键创建自己的任务，应成功获得不同 id，因为请求键也按 owner 隔离。缺身份、错误格式和未知 Token 都应稳定得到 401。

真实身份系统还涉及凭证验证、过期、撤销与传输保护，不能把本例 Token 映射直接升级为正式账户方案。验收时说明 Guard 已证明哪些身份边界、仓储负责哪些资源边界，并运行真实 HTTP 测试验证两者同时存在。

客户端即使绕开页面直接发请求，也必须得到相同结果，这才是服务器授权能够成立的原因。

## 官方参考

[Guard](https://docs.nestjs.com/guards)、[认证](https://docs.nestjs.com/security/authentication) 与[授权](https://docs.nestjs.com/security/authorization) 分别说明入口决策与权限模型。

[课程目录](./index.md) · [下一课：Filter 与 Interceptor](./07-Filter与Interceptor.md)
