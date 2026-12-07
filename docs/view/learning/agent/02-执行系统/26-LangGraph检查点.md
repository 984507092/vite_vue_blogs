---
title: "LangGraph Checkpoint：持久化与恢复"
description: "理解 thread_id、检查点和重放，防止把状态保存误认为外部副作用恰好一次。"
track: agent
stage: "02-执行系统"
order: 26
date: 2026-12-04
sources:
  - https://docs.langchain.com/oss/python/langgraph/persistence
  - https://www.sqlite.org/lang_transaction.html
---

# LangGraph Checkpoint：持久化与恢复

<MechanismDiagram id="agent-checkpoint-interrupt" title="检查点与中断：保存状态后恢复，副作用不能盲重放" />

**读图：** 图运行把状态与 thread_id 保存到 checkpointer，interrupt 将待决操作交给宿主和人工。批准结果通过 resume 回到同一任务，先重新校验主体、资源版本、预算及批准内容，再继续。虚线表示恢复时节点可能重跑中断之前的代码，不是从任意 Python 指令精确续跑。外部世界未随检查点冻结，因此已执行副作用需要幂等或操作查询，不能由恢复机制自动推断。

## 本课目标与前置

理解 thread_id、检查点和重放，防止把状态保存误认为外部副作用恰好一次。

前置：[25 LangGraph 状态图：节点、边与 Reducer](25-LangGraph状态图.md)；会运行 Python 脚本，理解字典、列表和异常。

## 保存的是执行状态，不是整个世界

检查点是执行边界上的状态快照和运行信息，用来暂停、恢复、查看历史和分支。LangGraph 通过 checkpointer 与 thread_id 关联执行；线程标识不是身份认证，应用须把主体、任务和它做受控映射。客户端不能凭猜测 ID 读取他人任务，框架也无法自动理解业务所有权。

内存 saver 适合同进程实验，退出后不会持久存在。跨进程恢复需真实后端，配置连接、迁移、保留和备份。消息可能含敏感正文，状态存储同样需要访问控制、加密与删除策略。检查点越多不一定越好，体积、成本和恢复速度需要权衡。

本地快照不是外部世界快照。节点先发邮件再保存，保存前崩溃可能重发；先记录已发再发送，崩溃可能根本没发。需要幂等键、outbox 或业务查询，不能选一个保存顺序就获得跨系统恰好一次。恢复代码也可能重新执行节点前半段，副作用必须独立考虑。

## 恢复前重新验证条件

任务是否还授权、预算是否够、来源是否过期、代码版本是否兼容，都要核对。用户取消后仍有检查点不代表可自动继续。schema 升级需要迁移，不能把旧状态交给新节点假定字段存在；恢复失败保留旧数据，避免空对象覆盖。恢复应产生新事件和尝试编号，不能悄悄重写原交付历史。

两个 worker 同时恢复会重复执行。租约、事务和版本比较保护本地状态，外部操作还要幂等。一个 worker 丢租约后不能继续写入；需在关键动作前验证 fencing token 或操作所有权。检查点和事件 ID 关联才能解释某个结果由哪次尝试产生。

下面文件快照只演示保存和读回，真实对照使用 InMemorySaver 展示状态读取。生产恢复要换持久后端并测试崩溃窗口，不能用同进程演示当部署验收。原子替换改善文件完整性，却不自动提供多机事务与耐久性。

### 故障窗口分析

在每个副作用前后列出崩溃点，分别写出本地状态和外部状态可能是什么。只有逐个窗口可解释，才能声称恢复策略完整。尤其测试已提交但响应丢失的情况；仅测试正常保存再读取，会遗漏最危险的重复动作窗口。

## 机制拆解

### 线程与用户

thread_id 是定位键，不是秘密或权限。服务器先验证主体拥有任务，再解析线程；不要将原始状态接口直接暴露给任意传参。

### 事件和快照

快照便于恢复，事件解释过程。保留最后事件 ID 与状态版本，工具 call ID 和预算不能仅用模型摘要代替。

### 副作用重放

纯计算可重算，外部写入不可假定可重算。保存稳定操作 ID 和结果，恢复先确认业务状态，避免重复发送或重复创建。

### 保留与删除

定义历史保留、备份与删除传播。来源删除后旧快照能否读取应有规则，不能只删除索引却在检查点继续泄露正文。

## 完整最小实验

临时文件原子替换后读回快照，检查下一节点和修订。

保存为 `examples/agent-lab/lessons/lesson_26.py`。在仓库根目录执行 `py -3 examples/agent-lab/lessons/lesson_26.py`，macOS/Linux 可把 `py -3` 换为 `python3`。下面包含完整脚本，没有省略号或待填函数。Python 标准库实验不连接真实模型，不把模拟决策声称为智能能力或线上验证。

```python
import json
from pathlib import Path
from tempfile import TemporaryDirectory
def save(path, state):
    pending = path.with_suffix(".pending")
    pending.write_text(json.dumps(state), encoding="utf8")
    pending.replace(path)
with TemporaryDirectory() as directory:
    path = Path(directory) / "checkpoint.json"
    save(path, {"task": "research", "revision": 2, "next": "verify", "read_ids": ["doc-1"]})
    restored = json.loads(path.read_text(encoding="utf8"))
    print(restored["next"], restored["revision"])
    assert restored["read_ids"] == ["doc-1"]
```

### 输入与预期输出

输出 verify 2，读回保留 doc-1。不会在仓库生成持久数据库。

### 逐步读懂结果

替换防止正常读者看到半截 JSON，但并非完整耐久保证。revision 说明状态版本，真正并发写入要比较版本并原子更新。真实 saver 还保存框架调度元信息。

## 边界、失败与什么时候不用

内存 saver 不跨进程，文件替换不让外部动作恰好一次，旧权限可能失效。恢复时不核对代码版本会让旧字段被误解，重试计数也不能重置。

长任务和人工等待值得保存检查点；短请求可只记事件。生产后端选择先明确恢复语义、并发和隐私，再看驱动是否方便，不以示例运行代替故障验证。

## 练习与验收

模拟保存前后崩溃，列出重复与丢失窗口；给写操作稳定 ID，恢复先查询。再验证错误用户不能读取线程，旧 schema 不被默默加载。

不要只记录“运行成功”：先写下本页的输入、期望状态和允许的副作用，再运行正常与失败两个分支。把终端实际输出、错误类型和修正理由放入学习记录；若用真实模型替换模拟函数，要保留同一套执行契约，并增加模型响应校验、使用量、超时及权限日志。模型更换后重跑行为验证，不能把一次离线样例当作不同模型的共同保证。


## 真实框架行为测试

以下为配套项目实际文件的完整内容。保存到示例目录，运行本页和 README 中命令；代码与实际测试使用同一份实现。

```python
import unittest

from langgraph.types import Command

from langgraph_demo import make_approval_graph, make_research_graph


class LangGraphTests(unittest.TestCase):
    def test_conditional_route_reads_evidence(self):
        graph = make_research_graph()
        result = graph.invoke({"query": "tools", "evidence": [], "answer": ""}, {"configurable": {"thread_id": "normal"}})
        self.assertEqual(result["evidence"], ["doc-1"])
        self.assertIn("[doc-1]", result["answer"])

    def test_no_evidence_does_not_answer(self):
        graph = make_research_graph()
        result = graph.invoke({"query": "missing", "evidence": [], "answer": ""}, {"configurable": {"thread_id": "missing"}})
        self.assertEqual(result["answer"], "")

    def test_checkpoint_threads_are_isolated(self):
        graph = make_research_graph()
        first = {"configurable": {"thread_id": "first"}}
        second = {"configurable": {"thread_id": "second"}}
        graph.invoke({"query": "tools", "evidence": [], "answer": ""}, first)
        graph.invoke({"query": "missing", "evidence": [], "answer": ""}, second)
        self.assertEqual(graph.get_state(first).values["evidence"], ["doc-1"])
        self.assertEqual(graph.get_state(second).values["evidence"], [])

    def test_interrupt_stops_before_publish(self):
        graph = make_approval_graph()
        config = {"configurable": {"thread_id": "waiting"}}
        result = graph.invoke({"content": "draft", "approved": False, "published": False}, config)
        self.assertTrue(result.get("__interrupt__"))
        self.assertFalse(graph.get_state(config).values["published"])

    def test_rejection_never_publishes(self):
        graph = make_approval_graph()
        config = {"configurable": {"thread_id": "reject"}}
        graph.invoke({"content": "draft", "approved": False, "published": False}, config)
        result = graph.invoke(Command(resume={"approved": False}), config)
        self.assertFalse(result["published"])

    def test_explicit_approval_reaches_publish(self):
        graph = make_approval_graph()
        config = {"configurable": {"thread_id": "approve"}}
        graph.invoke({"content": "draft", "approved": False, "published": False}, config)
        result = graph.invoke(Command(resume={"approved": True}), config)
        self.assertTrue(result["published"])


if __name__ == "__main__":
    unittest.main()
```

## 运行真实框架对照

本例固定使用官方 PyPI 的 langgraph==1.2.25。进入 examples/agent-lab，执行 uv run --no-project --python 3.14 --with langgraph==1.2.25 python -m unittest -v test_langgraph_demo，或按 README 创建虚拟环境安装 requirements-langgraph.txt。完整框架代码见[状态图课程](./25-LangGraph状态图.md)，项目文件为 langgraph_demo.py。

本次实际运行六个真实框架测试，覆盖正常与无证据路由、thread 隔离、暂停、拒绝与批准，均通过。InMemorySaver 不跨进程保存，publish 只改变内存值，未发生外部发布。生产认证、持久后端和副作用幂等仍需独立实现与验证。

## 官方参考与继续学习

- [官方参考 1](https://docs.langchain.com/oss/python/langgraph/persistence)
- [官方参考 2](https://www.sqlite.org/lang_transaction.html)

资料核对日期为 2026-12-04。协议、SDK 和模型能力以使用时的官方版本为准；课程不硬编码名为 latest 的模型，不要求把密钥写进代码。

上一课：[25 LangGraph 状态图：节点、边与 Reducer](25-LangGraph状态图.md)

下一课：[27 LangGraph Interrupt：人工中断与恢复](27-LangGraph人工中断.md)

[阶段目录](./index.md) · [Agent 总路线](../index.md)
