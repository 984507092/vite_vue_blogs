---
title: "Tool Calling 与 Agent 循环"
description: "理解模型提出调用、应用执行工具、结果回到模型的控制循环。"
track: fullstack
stage: "10-AI与智能应用"
order: 6
date: 2026-12-07
sources:
  - https://platform.openai.com/docs/guides/function-calling
  - https://json-schema.org/understanding-json-schema/
---

# Tool Calling 与 Agent 循环

<MechanismDiagram id="agent-harness" title="Agent 循环与宿主控制" />

**读图：** 从目标和预算出发，宿主组装上下文交给模型；模型可回答或建议工具调用。调用进入执行环境前必须经过参数、权限、预算和确认策略检查，只有合法动作才真正执行。观察结果写回可追踪状态后，再决定继续下一轮、重规划或停止。图中回路不是无限循环许可，异常恢复也不能自动扩大权限；模型建议与操作系统权限属于不同层。

理解模型提出调用、应用执行工具、结果回到模型的控制循环。

## 模型和应用的职责

模型根据工具名称、描述和参数 Schema 生成调用请求。应用解析请求，检查工具是否允许、参数是否合法、当前用户是否有资源权限，然后执行真实函数。函数结果作为工具消息回传给模型，模型可能继续请求工具，也可能生成最终答案。工具调用是一份结构化请求，真正的数据库、文件或网络操作由宿主应用完成。

图中“思考”框只表示模型进行决策的概念步骤，不代表应用能读取隐藏推理，也不应要求保存模型的内部推理。可审计的是工具选择、参数摘要、执行结果和状态迁移。业务日志只记录需要的字段，避免把完整用户材料写入审计。

## 一个完全本地的执行器实验

在 Node.js 保存并运行下列代码。模型调用在这里使用固定对象模拟，目的是验证执行边界，而不是展示某家 SDK：

```js
const rows = [{ id: 't1', owner: 'alice', title: '学习事务' }]
const tools = {
  readTask({ id }, actor) {
    if (typeof id !== 'string') throw new Error('bad arguments')
    const row = rows.find(row => row.id === id && row.owner === actor)
    if (!row) return { error: 'not found' }
    return { title: row.title }
  }
}
const call = { id: 'call-1', name: 'readTask', arguments: { id: 't1' } }
function execute(call, actor) {
  if (!Object.hasOwn(tools, call.name)) throw new Error('tool not allowed')
  return { toolCallId: call.id, output: tools[call.name](call.arguments, actor) }
}
console.log(execute(call, 'alice')) // 标题
console.log(execute(call, 'bob')) // not found
```

注意 actor 由应用会话提供，没有让模型决定 owner。即使参数 Schema 声明了 id 是字符串，执行器仍做运行时校验。Schema 能帮助模型生成参数，不能代替服务器授权。

## 循环必须有终止条件

每轮设最大工具调用数、总耗时、输出大小和费用预算；单工具也设超时。工具返回失败后，决定是否允许重试、改参数或停止，不能让模型无限重复同一个写操作。写工具携带幂等键，外部副作用根据策略增加确认步骤；读工具也需要过滤权限和控制输出。

多个调用只有在相互独立时才能并行，例如读取两份已授权文档。先创建任务再给该任务发通知具有依赖，不能在参数尚未得到时并发。工具结果通过 call ID 对应原始请求，避免并发完成顺序变化导致结果错配。

## 状态如何保存

持久状态包括任务目标、当前步骤、工具执行记录、检查点和最终结果。恢复时不要仅重放整个对话，因为上次可能已经写入数据库却没来得及保存工具响应。对每次有副作用的调用记录操作 ID，在恢复时先查询执行结果，再决定是否继续。

## 练习与验收

为 readTask 加入非法 ID、未知工具和超大输出实验，再设计 createTask 的幂等操作 ID。模拟工具成功后进程中断，恢复时不能重复创建。能画出模型请求与应用执行两个边界，并解释哪个地方做授权、重试和审计，再学习多 Agent。

## 对“先读后写”显式建依赖

假设任务要求读取笔记再创建建议，只有读取完成才有创建参数；执行器不能为了提速把两者一起发出。模型连续提出相同写工具时，应用先核对步骤和操作身份，再决定重放还是拒绝。将循环实现成可注入 model.next 与 tools 的普通函数，可以用固定消息验证 call ID、预算和失败路径，真实模型只替换决策适配器。项目阶段补充的本地 AI 实验提供了这种完整循环。

## 官方参考

[参考 1](https://platform.openai.com/docs/guides/function-calling) · [参考 2](https://json-schema.org/understanding-json-schema/)

[返回全栈学习路线](/view/learning/fullstack/index.md)

[运行完整本地工具循环](../11-项目实战/11-本地检索与Agent协议项目.md) · [工具执行边界详解](../12-专题说明/AI与执行机制/02-工具执行与权限边界.md)
