---
title: "LangGraph 状态图：节点、边与 Reducer"
description: "理解节点更新、条件路由与状态合并，并通过真实 LangGraph 对照控制机制。"
track: agent
stage: "02-执行系统"
order: 25
date: 2026-12-04
sources:
  - https://docs.langchain.com/oss/python/langgraph/graph-api
  - https://www.anthropic.com/engineering/building-effective-agents
---

# LangGraph 状态图：节点、边与 Reducer

<MechanismDiagram id="agent-langgraph-state-updates" title="状态图：节点返回更新，Reducer 定义合并规则" />

**读图：** 已定义 schema 的状态进入图，节点 A、B 读取当前输入并返回部分更新；合流由各字段的 Reducer 决定覆盖、累加或其他规则，再经条件边选择后续节点或 END。箭头是图依赖与状态更新，不是每条边都发一次模型请求。并行节点写同一字段时必须有合适的合并契约，消息追加也要考虑重复和标识，不能把所有字段统一拼接。

## 本课目标与前置

理解节点更新、条件路由与状态合并，并通过真实 LangGraph 对照控制机制。

前置：[24 批处理：异步吞吐、关联与部分失败](24-批处理与吞吐.md)；会运行 Python 脚本，理解字典、列表和异常。

## 图负责协调，模型负责部分决策

LangGraph 用状态图组织长期、带循环的执行。节点接收状态，返回部分更新；边决定下一节点，条件边根据状态选择路径。节点可以是普通函数，也可以调用模型或工具。框架不要求每个节点都是 Agent，也不会因为画了循环就解决规划、权限和事实正确性。它提供控制结构，任务契约仍由应用定义。

状态 schema 要明确字段意义。messages 是对话，evidence 是已读证据，budget 是额度，更新规则不同。默认覆盖适合单值，累积列表可能需要 reducer。不要给所有列表都用相加，否则重试会重复追加，证据身份也会冲突。合并应有去重、顺序和并发语义，不能因为示例用加法就照搬。

节点返回差异，而不是复制整个旧状态。完整旧状态可能覆盖同轮其他节点更新，共享字段多写入者尤其危险。图的并发语义不同于普通逐行执行，必须明确哪些节点可同时运行、哪些更新可合并。带副作用工具不能把节点重入当纯函数重算；框架调度不会自动提供业务幂等。

## 条件边受程序约束

模型建议 tool，但预算为零，路由应停止；模型说 final，但证据缺失，应进入有限修复或不足状态。不要把任意模型字符串直接当节点名，未知路径和绕过验证都要在执行前拒绝。入口和终点明确，循环有业务预算；框架递归上限报错只是保护，不是目标完成。

调试时记录节点输入版本、输出差异和路由选择，先用确定性节点跑通，再接模型。框架状态错误与模型决策错误混合后很难定位。流式事件也要区分节点进度和最终验收，不能看到某节点输出文本就向用户宣布整个任务完成。

下面标准库脚本模拟状态图，配套真实 langgraph_demo.py 使用 StateGraph、START、END 和条件边。模拟不是框架实现，不覆盖并发和流式细节；真实对照单独安装固定版本并运行测试，才能声明该版本接口确实可用。

### 调试状态合并

给每个节点记录本次实际写入字段，比较执行前后的差异。如果 evidence 被清空，先查哪个节点覆盖，而不是先让模型重新推理。并行节点对同字段的更新还需符合框架 reducer 约定；把错误最小化成两个确定性节点，通常比在完整模型轨迹里猜原因更有效。

## 机制拆解

### 节点契约

节点返回符合 schema 的更新，IO 与纯计算分离。异常有类别，不能修改隐藏全局变量，使相同检查点重放产生不同结果。

### 路由出口

路由只返回已注册枚举，预算和证据先校验，模型提案后参与。终点由验收决定，不由模型随意声称 done。

### 合并规则

并行追加可能乱序，覆盖可能丢结果。使用带 ID 的产物，定义冲突优先级；不确定时显式失败而非取最后写入。

### 图与权限

框架不提供默认业务授权。工具、主体隔离和批准仍由执行层做；保存图状态不能让外部操作成为可回滚事务。

## 完整最小实验

节点返回部分状态，路由根据证据选择答案节点。

保存为 `examples/agent-lab/lessons/lesson_25.py`。在仓库根目录执行 `py -3 examples/agent-lab/lessons/lesson_25.py`，macOS/Linux 可把 `py -3` 换为 `python3`。下面包含完整脚本，没有省略号或待填函数。Python 标准库实验不连接真实模型，不把模拟决策声称为智能能力或线上验证。

```python
def search(state):
    return {"evidence": ["doc-1"], "steps": state["steps"] + 1}
def answer(state):
    if not state["evidence"]:
        raise ValueError("missing_evidence")
    return {"answer": "Tools need validation. [doc-1]", "steps": state["steps"] + 1}
nodes = {"search": search, "answer": answer}
state = {"evidence": [], "answer": None, "steps": 0}
node = "search"
while node != "END":
    state.update(nodes[node](dict(state)))
    node = "answer" if node == "search" and state["evidence"] else "END"
print(state["answer"], state["steps"])
assert state["steps"] == 2
```

### 输入与预期输出

输出带 doc-1 引用的结论和步骤数 2。真实框架对照在 examples/agent-lab/langgraph_demo.py。

### 逐步读懂结果

answer 只更新答案和计数，不覆盖证据。顺序执行无需 reducer；真实并行写同字段时需合并策略。确定性示例验证控制，不证明模型正确。

## 边界、失败与什么时候不用

列表相加可能重复，整状态回写可能丢并发结果，递归上限不能替代预算。框架版本不同接口也可能变，必须运行真实对照而非只看模拟通过。

长任务、分支循环、恢复和人工中断适合图；两步纯函数无需套框架。先稳定节点契约，再引入图，减少一次调试多个未知层的负担。

## 练习与验收

增加无命中与预算出口，保证不会无证据回答。运行真实框架测试，比较输入输出，再为并行产物设计去重 reducer 并验证冲突。

不要只记录“运行成功”：先写下本页的输入、期望状态和允许的副作用，再运行正常与失败两个分支。把终端实际输出、错误类型和修正理由放入学习记录；若用真实模型替换模拟函数，要保留同一套执行契约，并增加模型响应校验、使用量、超时及权限日志。模型更换后重跑行为验证，不能把一次离线样例当作不同模型的共同保证。


## 真实 LangGraph 完整对照

以下为配套项目实际文件的完整内容。保存到示例目录，运行本页和 README 中命令；代码与实际测试使用同一份实现。

```python
from typing import TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt


class ResearchState(TypedDict):
    query: str
    evidence: list[str]
    answer: str


def make_research_graph():
    def search(state):
        return {"evidence": ["doc-1"] if state["query"] == "tools" else []}

    def route(state):
        return "answer" if state["evidence"] else "stop"

    def answer(state):
        return {"answer": "Host validates tool permissions. [doc-1]"}

    builder = StateGraph(ResearchState)
    builder.add_node("search", search)
    builder.add_node("answer", answer)
    builder.add_edge(START, "search")
    builder.add_conditional_edges("search", route, {"answer": "answer", "stop": END})
    builder.add_edge("answer", END)
    return builder.compile(checkpointer=InMemorySaver())


class ApprovalState(TypedDict):
    content: str
    approved: bool
    published: bool


def make_approval_graph():
    def approval(state):
        decision = interrupt({"operation": "publish_local_preview", "content": state["content"]})
        if not isinstance(decision, dict) or type(decision.get("approved")) is not bool:
            raise ValueError("invalid_approval")
        return {"approved": decision["approved"]}

    def publish(state):
        if not state["approved"]:
            raise PermissionError("not_approved")
        return {"published": True}

    builder = StateGraph(ApprovalState)
    builder.add_node("approval", approval)
    builder.add_node("publish", publish)
    builder.add_edge(START, "approval")
    builder.add_conditional_edges("approval", lambda state: "publish" if state["approved"] else "stop", {"publish": "publish", "stop": END})
    builder.add_edge("publish", END)
    return builder.compile(checkpointer=InMemorySaver())


if __name__ == "__main__":
    graph = make_research_graph()
    config = {"configurable": {"thread_id": "demo-research"}}
    result = graph.invoke({"query": "tools", "evidence": [], "answer": ""}, config)
    print(result["answer"])
    print(graph.get_state(config).values["evidence"])
    approval_graph = make_approval_graph()
    approval_config = {"configurable": {"thread_id": "demo-approval"}}
    paused = approval_graph.invoke({"content": "Local preview", "approved": False, "published": False}, approval_config)
    print(bool(paused.get("__interrupt__")))
    resumed = approval_graph.invoke(Command(resume={"approved": False}), approval_config)
    print(resumed["published"])
```

## 运行真实框架对照

本例固定使用官方 PyPI 的 langgraph==1.2.25。进入 examples/agent-lab，执行 uv run --no-project --python 3.14 --with langgraph==1.2.25 python -m unittest -v test_langgraph_demo，或按 README 创建虚拟环境安装 requirements-langgraph.txt。完整框架代码见[状态图课程](./25-LangGraph状态图.md)，项目文件为 langgraph_demo.py。

本次实际运行六个真实框架测试，覆盖正常与无证据路由、thread 隔离、暂停、拒绝与批准，均通过。InMemorySaver 不跨进程保存，publish 只改变内存值，未发生外部发布。生产认证、持久后端和副作用幂等仍需独立实现与验证。

## 官方参考与继续学习

- [官方参考 1](https://docs.langchain.com/oss/python/langgraph/graph-api)
- [官方参考 2](https://www.anthropic.com/engineering/building-effective-agents)

资料核对日期为 2026-12-04。协议、SDK 和模型能力以使用时的官方版本为准；课程不硬编码名为 latest 的模型，不要求把密钥写进代码。

上一课：[24 批处理：异步吞吐、关联与部分失败](24-批处理与吞吐.md)

下一课：[26 LangGraph Checkpoint：持久化与恢复](26-LangGraph检查点.md)

[阶段目录](./index.md) · [Agent 总路线](../index.md)
