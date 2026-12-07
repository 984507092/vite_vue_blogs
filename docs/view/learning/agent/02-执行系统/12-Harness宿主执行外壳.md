---
title: "Harness：宿主执行外壳负责什么"
description: "把模型适配、工具执行、策略、日志和恢复放入明确的宿主边界。"
track: agent
stage: "02-执行系统"
order: 12
date: 2026-12-04
sources:
  - https://www.anthropic.com/engineering/building-effective-agents
  - https://developers.openai.com/api/docs/guides/function-calling
---

# Harness：宿主执行外壳负责什么

<MechanismDiagram id="agent-harness" title="Agent 循环与宿主控制" />

**读图：** 从目标和预算出发，宿主组装上下文交给模型；模型可回答或建议工具调用。调用进入执行环境前必须经过参数、权限、预算和确认策略检查，只有合法动作才真正执行。观察结果写回可追踪状态后，再决定继续下一轮、重规划或停止。图中回路不是无限循环许可，异常恢复也不能自动扩大权限；模型建议与操作系统权限属于不同层。

## 本课目标与前置

把模型适配、工具执行、策略、日志和恢复放入明确的宿主边界。

前置：[11 Python asyncio 事件循环：并发与取消](../01-Agent基础/11-Python事件循环.md)；会运行 Python 脚本，理解字典、列表和异常。

## 模型周围的运行系统

Harness 指围绕模型的宿主执行外壳，通常包括请求组装、模型适配、工具注册、参数校验、权限、预算、事件记录、状态保存和结果验收。它不是某个特定 SDK，也不是更强模型的名字。模型提出动作，harness 决定该动作能否执行、怎样执行、执行结果如何进入下一轮。没有这个边界，聊天文本可能直接变成系统操作。

同一模型放在不同 harness 中会表现不同：一个只提供网页搜索，另一个提供文件、终端和浏览器；一个限制六步，另一个没有限制；一个要求引用已读证据，另一个允许直接回答。比较模型前需要固定这些条件，否则可能把工具与上下文的差异误当模型能力变化。版本记录应包括模型配置和宿主策略，而非只有模型 ID。

执行外壳应分层。策略层检查谁能对什么资源做什么；执行层调用工具；状态层保存发生了什么；决策层生成下一步建议。分层不一定意味着微服务，单文件也能实现。关键是授权检查不能藏在 prompt，工具函数不能偷偷改变模型预算，日志也不能依赖模型自述。每个职责有独立输入与结果，才容易测试。

## 先限制动作，再优化智能

工具注册表由可信代码提供，不接受模型动态生成任意函数名。执行前检查参数、主体、资源范围和预算；执行后记录状态、耗时、结果摘要与错误类别。输入与输出的敏感字段脱敏，日志保留关联 ID。完整观察正文可另存受控存储，不能为了方便把所有内容发到开放监控平台。

harness 还需要知道正在等什么。模型响应、工具响应、批准和恢复各有状态，不能统称运行中。工具成功而模型超时，应从已保存观察继续，不重复真实动作。写操作结果未知时查询业务状态，不能假定检查点意味着外部世界可以回滚。恢复正确性来自操作语义、幂等与状态结合。

下面的宿主只允许大写工具，验证、预算和日志都在调用之前后清楚发生。它是执行机制的小模型，不包含真正语言模型。接入模型后不要改变 gate，让不确定的决策在相同契约下运行，才能测到模型本身的选择质量。

## 机制拆解

### 适配层

把不同提供方响应转换为统一动作对象，处理 call ID、结构错误和 usage。不能因某个模型没有严格输出就放宽全部执行权限；不支持的能力应明确拒绝或回退。

### 策略层

权限按主体、动作、资源与任务判断。工具在注册表里不代表每个用户都能调用；读取资料与导出资料也不是同一授权。策略要可独立测试。

### 记录层

事件记录实际操作，不记录模型想象的完成。使用任务 ID、步骤 ID 和操作 ID 关联，保存失败也要有明确处理，避免外部动作成功后丢失审计证据。

### 可替换性

模型和工具实现可以替换，但权限和验收保持稳定。这样升级不会悄悄把受控助手变成任意执行器，也更容易做回归对比。

## 完整最小实验

调用经过 gate，只有一个允许的工具和一次执行额度。

保存为 `examples/agent-lab/lessons/lesson_12.py`。在仓库根目录执行 `py -3 examples/agent-lab/lessons/lesson_12.py`，macOS/Linux 可把 `py -3` 换为 `python3`。下面包含完整脚本，没有省略号或待填函数。Python 标准库实验不连接真实模型，不把模拟决策声称为智能能力或线上验证。

```python
class Harness:
    def __init__(self):
        self.remaining = 1
        self.events = []
    def call(self, name, args):
        if name != "uppercase":
            raise PermissionError("tool_denied")
        if set(args) != {"text"} or not isinstance(args["text"], str):
            raise ValueError("invalid_arguments")
        if self.remaining <= 0:
            raise RuntimeError("budget_exceeded")
        self.remaining -= 1
        result = args["text"].upper()
        self.events.append({"tool": name, "result": result})
        return result
harness = Harness()
print(harness.call("uppercase", {"text": "agent"}))
try:
    harness.call("uppercase", {"text": "again"})
except RuntimeError as error:
    print(error)
assert len(harness.events) == 1
```

### 输入与预期输出

输出 AGENT 与 budget_exceeded，事件只有一次。

### 逐步读懂结果

工具名、参数和预算均在调用前核对；耗尽后不会创建第二条执行事件。模型未来即使重复提同一工具，也无法靠措辞绕过 gate。真实操作还要处理计费预留与失败释放规则。

## 边界、失败与什么时候不用

单进程内存计数不是跨进程全局限额。多个 worker 需要原子预算或中央配额；日志写入失败也不能忽略。harness 不会自动提供操作系统隔离，沙箱属于另一层边界。

即使只做两种工具，也值得有一个统一执行入口。无需一开始建复杂平台，先用清楚函数分层；当多模型、恢复与外部写入增加时，再拆持久化与调度组件。

## 练习与验收

增加用户字段与工具白名单，证明工具存在但当前主体无权时不会执行。给预算不足和参数错误各写测试，记录操作前后事件数量。

不要只记录“运行成功”：先写下本页的输入、期望状态和允许的副作用，再运行正常与失败两个分支。把终端实际输出、错误类型和修正理由放入学习记录；若用真实模型替换模拟函数，要保留同一套执行契约，并增加模型响应校验、使用量、超时及权限日志。模型更换后重跑行为验证，不能把一次离线样例当作不同模型的共同保证。

## 官方参考与继续学习

- [官方参考 1](https://www.anthropic.com/engineering/building-effective-agents)
- [官方参考 2](https://developers.openai.com/api/docs/guides/function-calling)

资料核对日期为 2026-12-04。协议、SDK 和模型能力以使用时的官方版本为准；课程不硬编码名为 latest 的模型，不要求把密钥写进代码。

上一课：[11 Python asyncio 事件循环：并发与取消](../01-Agent基础/11-Python事件循环.md)

下一课：[13 执行环境：目录、依赖、凭据与进程](13-执行环境.md)

[阶段目录](./index.md) · [Agent 总路线](../index.md)
