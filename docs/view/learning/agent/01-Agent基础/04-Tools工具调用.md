---
title: "Tools 工具调用：契约与运行时校验"
description: "为工具定义输入输出，理解模型生成参数与宿主实际执行之间的边界。"
track: agent
stage: "01-Agent基础"
order: 4
date: 2026-12-04
sources:
  - https://developers.openai.com/api/docs/guides/function-calling
  - https://modelcontextprotocol.io/specification/latest/basic/security_best_practices
---

# Tools 工具调用：契约与运行时校验

<MechanismDiagram id="agent-tool-contract" title="Tools：模型建议经过宿主门禁才成为真实调用" />

**读图：** 模型看到工具契约后返回名称、参数和调用 ID，宿主按白名单查找实现，执行运行时校验和主体授权，再调用真实能力。结果校验、限额与调用 ID 关联完成后才作为数据回到模型。右列拒绝出口不会产生工具副作用。箭头是建议到执行的责任交接，不能把模型选择正确工具、Schema 合法或“只读”三个条件当作已获得全部权限。

## 本课目标与前置

为工具定义输入输出，理解模型生成参数与宿主实际执行之间的边界。

前置：[03 环境感知、行动与反馈：可靠闭环](03-环境感知行动反馈.md)；会运行 Python 脚本，理解字典、列表和异常。

## 工具是一项受约束能力

工具可以搜索授权资料、读取文档或计算合计。模型看到名称、描述与参数 schema 后生成建议，宿主解析建议、校验参数和主体权限，再调用真实实现。模型并不会因为看见函数名就拥有数据库连接。执行独立出来，是为了不让一段概率生成的数据直接触发任意操作。

名称应描述业务动作，参数表达必要业务字段。相比执行任意 SQL，“查询当前用户的订单状态”更容易限制。不要暴露看似简单、实际接受任意路径或代码的字符串。最小权限既减少风险，也减少模型的选择歧义；越接近稳定业务动作，越容易给出清楚说明、样例和验收。

JSON Schema 能帮助形成结构，但不能替代服务端验证。宿主应拒绝未知字段、类型错误、长度越界、错误枚举和不属于当前主体的资源。Python 中布尔是整数的子类，校验时要区分；路径字符串没有两个点，也不表示落在安全目录，要解析后检查。不能只靠提示词要求模型“务必正确”。

## 正常与错误都要有契约

返回对象应区分成功数据与错误。未命中是正常空结果，参数非法是调用错误，限流是运行限制，权限拒绝是边界。明确类别后，模型才能选择正确路径，宿主也能控制重试。不要把堆栈、密钥和数据库连接串全部返回给模型，错误信息应足够排错且经过脱敏。

结果要限制体积。整张表挤占上下文，还可能夹带不相关敏感字段。返回最小字段，提供分页和资源 ID；若截断要明确标记，避免以为集合完整。输出白名单比事后要求模型不泄露更可验证。调用 ID 也很重要，并行结果必须按 ID 对应，不能靠谁先返回匹配谁。

参数通过验证、操作执行成功和业务目标实现，是三个检查层面。写工具可能需要预览、批准和幂等键，执行后还应读回验证。描述解释能力，服务端强制权限；这两个层次不能混成一段模型能够重写的自然语言承诺。

## 机制拆解

### 形状与事实

schema 检查形状，业务逻辑检查事实。订单 ID 是字符串只说明类型；是否属于用户、是否可退款要查询当前数据。两者都做，不能在类型层面承诺资源授权。

### 结构化结果

结果应有稳定字段与大小上限。可重试错误给出类别和等待建议，永久错误说明可修复条件。不要把错误自然语言当程序分支唯一依据，机器需要明确的状态码。

### 关联关系

每个工具调用保留调用 ID，响应带回相同 ID。多个工具并发时，结果顺序可能变化；关联错位会导致引用错误，即使每个工具内部都完全正确也会产生错误结论。

### 副作用分级

只读也会泄露数据，写入还会重复产生结果。按敏感度与操作后果配权限。一个只读工具获得授权，不等于相同资源上的删除、发送或发布也被授权。

## 完整最小实验

只允许名为 add 的工具，参数必须恰好是两个真正整数。

保存为 `examples/agent-lab/lessons/lesson_04.py`。在仓库根目录执行 `py -3 examples/agent-lab/lessons/lesson_04.py`，macOS/Linux 可把 `py -3` 换为 `python3`。下面包含完整脚本，没有省略号或待填函数。Python 标准库实验不连接真实模型，不把模拟决策声称为智能能力或线上验证。

```python
def invoke(name, arguments):
    if name != "add":
        raise ValueError("tool_not_allowed")
    if not isinstance(arguments, dict) or set(arguments) != {"left", "right"}:
        raise ValueError("invalid_fields")
    if any(type(arguments[key]) is not int for key in arguments):
        raise ValueError("integer_required")
    return {"ok": True, "data": arguments["left"] + arguments["right"]}
print(invoke("add", {"left": 2, "right": 3}))
for name, args in [("shell", {}), ("add", {"left": True, "right": 2})]:
    try:
        invoke(name, args)
    except ValueError as error:
        print(error)
```

### 输入与预期输出

成功结果为 5，随后为 tool_not_allowed 和 integer_required。

### 逐步读懂结果

未知名称不能变成任意函数调用。使用 type(value) is int 阻止 True 冒充整数。真实工具还要做范围限制，返回体限制以及用户资源校验；本例刻意没有任何外部副作用。

## 边界、失败与什么时候不用

不要使用 eval、动态全局函数查找或将参数拼接到 shell。符合 schema 不证明内容真实或已获授权。工具超时要判断结果是否未知，不能自动重复执行所有写操作。

确定性代码能直接做的业务不必绕模型。工具调用适合在少数清楚能力间选择；若调用链始终固定，普通工作流可能更简单。工具粒度太细增加轮次，太粗又隐藏权限边界。

## 练习与验收

添加数值范围和 call_id，测试缺字段、未知字段、浮点、布尔、超界五种错误。让结果保留 call_id，打乱两个响应顺序后仍正确关联。

不要只记录“运行成功”：先写下本页的输入、期望状态和允许的副作用，再运行正常与失败两个分支。把终端实际输出、错误类型和修正理由放入学习记录；若用真实模型替换模拟函数，要保留同一套执行契约，并增加模型响应校验、使用量、超时及权限日志。模型更换后重跑行为验证，不能把一次离线样例当作不同模型的共同保证。

## 官方参考与继续学习

- [官方参考 1](https://developers.openai.com/api/docs/guides/function-calling)
- [官方参考 2](https://modelcontextprotocol.io/specification/latest/basic/security_best_practices)

资料核对日期为 2026-12-04。协议、SDK 和模型能力以使用时的官方版本为准；课程不硬编码名为 latest 的模型，不要求把密钥写进代码。

上一课：[03 环境感知、行动与反馈：可靠闭环](03-环境感知行动反馈.md)

下一课：[05 Skills 技能包：Markdown 指南与资源](05-Skills技能包.md)

[阶段目录](./index.md) · [Agent 总路线](../index.md)
