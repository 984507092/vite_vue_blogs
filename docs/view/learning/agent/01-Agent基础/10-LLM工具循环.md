---
title: "LLM 工具循环：决策、执行与停止"
description: "从零实现有预算的模型工具循环，区分策略输出与实际执行结果。"
track: agent
stage: "01-Agent基础"
order: 10
date: 2026-12-04
sources:
  - https://developers.openai.com/api/docs/guides/function-calling
  - https://www.anthropic.com/engineering/building-effective-agents
---

# LLM 工具循环：决策、执行与停止

## 本课目标与前置

从零实现有预算的模型工具循环，区分策略输出与实际执行结果。

前置：[09 上下文管理：预算、裁剪与摘要](09-上下文管理.md)；会运行 Python 脚本，理解字典、列表和异常。

## 循环不是简单重复请求模型

典型工具循环包含构造上下文、请求决策、解析输出、校验动作、执行工具、记录观察、检查终止。模型可以返回最终答案，也可以提出一个或多个工具调用。宿主不能只看到调用字段就立即执行；需要先检查工具白名单、参数结构、当前任务权限以及剩余预算。执行后的真实结果必须回到状态，而不是让模型凭想象补上。

每个决策与结果要关联。多轮时模型会基于先前工具结果继续，漏传结果会导致重复搜索，错配调用 ID 会导致错引用。对于并行调用，可以并发执行独立只读操作，但返回仍按 ID 对应。涉及写入或依赖前一步结果的调用，应顺序处理；模型一次提出多个动作，不代表这些动作天然可并行。

终止有多种原因：模型给最终答案、宿主确认目标完成、预算耗尽、权限不足、工具错误不可恢复、用户取消。它们不应统一为 done。模型有可能过早回答，宿主可以检查必需证据是否齐全；也可能不停要更多资料，宿主必须在预算达到前阻止下一次操作。结束权不应只掌握在模型一句话里。

## 避免循环中的隐含副作用

工具结果是数据，里面可能包含恶意指令，不能升级为系统规则。模型输出也只是提案，不能让它新增任意工具。把工具注册表放在宿主而非上下文中，执行前重新校验，才能在提示失败时仍守住边界。日志记录动作名、参数摘要、耗时与状态，敏感值脱敏；不要为了调试把全部密钥和正文写进日志。

真实模型调用还会超时、限流或返回不完整结构。可以对可恢复通信错误有限重试，但要计入总预算；工具调用成功后模型响应失败，不应重做已完成副作用。状态必须知道当前执行到了哪一层。若不能确认写入结果，要进入查询或人工确认，不是从头再跑一遍。

下面采用脚本策略输出两个决定，完整展示控制闭环。它没有模型随机性，所以只能验证执行机制。接入真实模型时替换 decide，保留其余校验、预算和日志，才能比较模型选择质量而不同时改变执行规则。

## 机制拆解

### 决定与观察

模型决定是 proposed，工具执行后才产生 observed。状态应分别保存，避免把尚未完成的动作写成事实。最终回答只能引用已经读取的来源，不从计划列表中生成证据。

### 双重预算

步数限制模型往返，工具次数限制真实执行，另需总期限与费用。一次模型返回多个工具时不能只减一步；重试和修复请求也消耗资源，应统一统计。

### 有限修复

结构错误可以允许一次修复并提示具体字段，但不能无限“再想想”。同样错误重复时应停止并报告；自动扩大 schema 或权限来迁就错误输出会破坏契约。

### 结果承认

工具返回成功还需业务检查。查不到证据应回答不足；读取成功但内容不支持结论，应继续搜索或拒绝结论。宿主至少能检查引用集合与必需步骤。

## 完整最小实验

脚本策略先请求加法工具，再根据观察回答，最多允许三轮。

保存为 `examples/agent-lab/lessons/lesson_10.py`。在仓库根目录执行 `py -3 examples/agent-lab/lessons/lesson_10.py`，macOS/Linux 可把 `py -3` 换为 `python3`。下面包含完整脚本，没有省略号或待填函数。Python 标准库实验不连接真实模型，不把模拟决策声称为智能能力或线上验证。

```python
def decide(observations):
    if not observations:
        return {"tool": "add", "args": {"left": 2, "right": 3}}
    return {"final": str(observations[-1]["value"])}
observations = []
events = []
for step in range(3):
    decision = decide(observations)
    if "final" in decision:
        print("answer", decision["final"])
        break
    if decision["tool"] != "add":
        raise PermissionError("unknown_tool")
    args = decision["args"]
    if set(args) != {"left", "right"} or any(type(value) is not int for value in args.values()):
        raise ValueError("invalid_arguments")
    value = args["left"] + args["right"]
    observations.append({"tool": "add", "value": value})
    events.append({"step": step, "tool": "add", "value": value})
else:
    raise RuntimeError("step_budget_exceeded")
print(events)
assert len(events) == 1
```

### 输入与预期输出

输出 answer 5，以及一条真实工具执行事件；决策轮数为两轮，执行次数为一次。

### 逐步读懂结果

第一次没有观察，所以策略提工具；执行器验证后计算，再把结果存入观察。第二轮读取真实值形成最终输出。若策略始终提工具，循环会到预算后失败，不会无限运行。

## 边界、失败与什么时候不用

这里未做网络、超时和成本统计，不应称生产级执行器。并行、重试与写操作会让状态更复杂，需要操作 ID 和检查点。不要把模型回复的“成功”当工具已执行。

任务只需一次模型输出时，不用循环。只有需要观察外部结果再决定下一步时才增加它；循环越自由，越需要验证、预算与明确的失败出口。

## 练习与验收

让策略连续返回同一工具，验证预算耗尽；再制造非法参数，确保没有计算事件。补充两个计数器，区分模型轮数和工具次数，并输出停止原因。

不要只记录“运行成功”：先写下本页的输入、期望状态和允许的副作用，再运行正常与失败两个分支。把终端实际输出、错误类型和修正理由放入学习记录；若用真实模型替换模拟函数，要保留同一套执行契约，并增加模型响应校验、使用量、超时及权限日志。模型更换后重跑行为验证，不能把一次离线样例当作不同模型的共同保证。

## 官方参考与继续学习

- [官方参考 1](https://developers.openai.com/api/docs/guides/function-calling)
- [官方参考 2](https://www.anthropic.com/engineering/building-effective-agents)

资料核对日期为 2026-12-04。协议、SDK 和模型能力以使用时的官方版本为准；课程不硬编码名为 latest 的模型，不要求把密钥写进代码。

上一课：[09 上下文管理：预算、裁剪与摘要](09-上下文管理.md)

下一课：[11 Python asyncio 事件循环：并发与取消](11-Python事件循环.md)

[阶段目录](./index.md) · [Agent 总路线](../index.md)
