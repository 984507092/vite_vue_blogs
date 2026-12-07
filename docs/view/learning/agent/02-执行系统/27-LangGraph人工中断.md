---
title: "LangGraph Interrupt：人工中断与恢复"
description: "理解 interrupt、Command(resume) 与节点重入，把批准绑定到具体预览。"
track: agent
stage: "02-执行系统"
order: 27
date: 2026-12-04
sources:
  - https://docs.langchain.com/oss/python/langgraph/interrupts
  - https://docs.langchain.com/oss/python/langgraph/persistence
---

# LangGraph Interrupt：人工中断与恢复

<MechanismDiagram id="agent-checkpoint-interrupt" title="检查点与中断：保存状态后恢复，副作用不能盲重放" />

**读图：** 图运行把状态与 thread_id 保存到 checkpointer，interrupt 将待决操作交给宿主和人工。批准结果通过 resume 回到同一任务，先重新校验主体、资源版本、预算及批准内容，再继续。虚线表示恢复时节点可能重跑中断之前的代码，不是从任意 Python 指令精确续跑。外部世界未随检查点冻结，因此已执行副作用需要幂等或操作查询，不能由恢复机制自动推断。

## 本课目标与前置

理解 interrupt、Command(resume) 与节点重入，把批准绑定到具体预览。

前置：[26 LangGraph Checkpoint：持久化与恢复](26-LangGraph检查点.md)；会运行 Python 脚本，理解字典、列表和异常。

## 真正暂停，而不只是模型提问

模型说需要确认，后台却继续写入，不是人工控制。可靠环节应暂停、保存状态、展示可审阅预览，等待可信通道给决定，再校验并恢复。LangGraph interrupt 提供控制机制，但用户身份、预览摘要和资源权限仍是宿主职责。框架无法知道一个聊天字符串是否来自真正授权者。

中断需要 checkpointer 和可定位的 thread_id。节点调用 interrupt 返回暂停信息，宿主展示，之后用 Command(resume=...) 继续同一次执行。恢复值是外部输入，必须验证类型、主体、任务和预览，不是收到 true 就无条件执行。拒绝应是正常分支，不通过重复询问逼用户同意。

恢复可能从节点开头重入，中断前代码会再次运行。不要先发邮件再 interrupt，也不要在前半段重复扣预算或创建不可幂等对象。预览计算应纯或幂等，副作用在批准验证后，仍用操作 ID 防重。多个中断的顺序改变也可能影响旧检查点，升级需兼容或迁移。

## 批准是具体授权

预览包含内容、对象、目标位置和影响，批准绑定这些字段以及主体和有效期。改正文、改目标、换用户或换任务，旧批准都失效。哈希用于内容比对，不提供身份认证；不能因为公开一个摘要就让任何人恢复。批准事件必须由已认证界面或可信渠道产生。

等待期间权限、预算和资源版本可能变化，恢复前重新检查。取消和过期预览拒绝执行，资源冲突则生成新预览，不自动覆盖。等待不能占住昂贵连接与线程，任务明确 waiting_approval，调度器让出资源。UI 应展示现在在等谁，以及拒绝会发生什么。

下面模拟状态暂停与内容绑定，真实 LangGraph 对照另测试 interrupt 与 Command。模拟不替代账户系统，也不声称提供完整框架行为。学习重点是暂停控制和权限校验相互配合，不能把任意模型生成的 approved 字段当用户批准。

### 人工界面的核对

确认界面必须展示这次操作的完整对象与影响，而非只有同意按钮。恢复消息应关联具体预览，用户在等待期间修改了内容，就生成新预览。测试还应断言等待和拒绝两条路径没有发生后续副作用，这比只检查 interrupt 对象出现更接近真实需求。

## 机制拆解

### 暂停点

暂停后后续动作不再发生，状态有下一步与预览身份。只在最终回答中询问、工具却已执行，不能补救之前副作用；批准应位于真正执行前。

### 恢复值

使用枚举决定与预览 ID，不从模糊文字猜。对拒绝、过期和不匹配分别给结果；模型建议可展示，但不能充当可信用户事件。

### 重入安全

中断前代码可重复，后半段也需业务幂等。日志和计数用稳定事件 ID 去重，不要每次恢复都累加出虚假执行次数。

### 等待有效期

人工等待不无限延长授权。过期重新预览，权限撤销立即生效；恢复时引用当前资源版本而非旧记忆，避免把延迟批准用到新内容。

## 完整最小实验

内容变化无法使用原批准，用户拒绝后状态转为 rejected。

保存为 `examples/agent-lab/lessons/lesson_27.py`。在仓库根目录执行 `py -3 examples/agent-lab/lessons/lesson_27.py`，macOS/Linux 可把 `py -3` 换为 `python3`。下面包含完整脚本，没有省略号或待填函数。Python 标准库实验不连接真实模型，不把模拟决策声称为智能能力或线上验证。

```python
import hashlib
def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()
state = {"status": "waiting_approval", "user": "alice", "preview": digest("report-v1")}
def resume(user, content, approved):
    if state["status"] != "waiting_approval":
        raise ValueError("not_waiting")
    if user != state["user"] or digest(content) != state["preview"]:
        raise PermissionError("approval_mismatch")
    state["status"] = "approved" if approved else "rejected"
try:
    resume("alice", "report-v2", True)
except PermissionError as error:
    print(error)
resume("alice", "report-v1", False)
print(state["status"])
assert state["status"] == "rejected"
```

### 输入与预期输出

输出 approval_mismatch 和 rejected，没有发布操作。

### 逐步读懂结果

无效恢复不修改等待状态，合法拒绝正常结束。摘要只是完整性绑定，真实系统还验证认证身份、目标和期限。后续提交节点依然需要幂等防止恢复重跑。

## 边界、失败与什么时候不用

interrupt 前副作用可能重复，改变中断顺序可能破坏旧执行。模型说用户同意并不构成批准，拒绝也不能当临时错误重试；等待时资源和权限仍可能变化。

高影响写入、外发和关键不确定选择适合人工点；普通只读无需每步确认。用户应看到具体可审阅产物，而不是对一份模糊未来计划反复点击同意。

## 练习与验收

把目标、期限和资源版本加入摘要，验证任一变化都失效。运行真实框架批准和拒绝用例，确认副作用只在有效批准后发生，并记录重入计数。

不要只记录“运行成功”：先写下本页的输入、期望状态和允许的副作用，再运行正常与失败两个分支。把终端实际输出、错误类型和修正理由放入学习记录；若用真实模型替换模拟函数，要保留同一套执行契约，并增加模型响应校验、使用量、超时及权限日志。模型更换后重跑行为验证，不能把一次离线样例当作不同模型的共同保证。

## 运行真实框架对照

本例固定使用官方 PyPI 的 langgraph==1.2.25。进入 examples/agent-lab，执行 uv run --no-project --python 3.14 --with langgraph==1.2.25 python -m unittest -v test_langgraph_demo，或按 README 创建虚拟环境安装 requirements-langgraph.txt。完整框架代码见[状态图课程](./25-LangGraph状态图.md)，项目文件为 langgraph_demo.py。

本次实际运行六个真实框架测试，覆盖正常与无证据路由、thread 隔离、暂停、拒绝与批准，均通过。InMemorySaver 不跨进程保存，publish 只改变内存值，未发生外部发布。生产认证、持久后端和副作用幂等仍需独立实现与验证。

## 官方参考与继续学习

- [官方参考 1](https://docs.langchain.com/oss/python/langgraph/interrupts)
- [官方参考 2](https://docs.langchain.com/oss/python/langgraph/persistence)

资料核对日期为 2026-12-04。协议、SDK 和模型能力以使用时的官方版本为准；课程不硬编码名为 latest 的模型，不要求把密钥写进代码。

上一课：[26 LangGraph Checkpoint：持久化与恢复](26-LangGraph检查点.md)

下一课：[28 短期记忆：任务状态与工作记忆](../03-记忆与知识/28-短期记忆.md)

[阶段目录](./index.md) · [Agent 总路线](../index.md)
