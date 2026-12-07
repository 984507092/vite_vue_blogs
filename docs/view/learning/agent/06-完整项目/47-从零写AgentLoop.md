---
title: "项目一：从零写 Agent Loop"
description: "把工具、预算、观察和证据验收连成完整可运行的离线循环。"
track: agent
stage: "06-完整项目"
order: 47
date: 2026-12-04
sources:
  - https://developers.openai.com/api/docs/guides/function-calling
  - https://www.anthropic.com/engineering/building-effective-agents
---

# 项目一：从零写 Agent Loop

<MechanismDiagram id="agent-harness" title="Agent 循环与宿主控制" />

**读图：** 从目标和预算出发，宿主组装上下文交给模型；模型可回答或建议工具调用。调用进入执行环境前必须经过参数、权限、预算和确认策略检查，只有合法动作才真正执行。观察结果写回可追踪状态后，再决定继续下一轮、重规划或停止。图中回路不是无限循环许可，异常恢复也不能自动扩大权限；模型建议与操作系统权限属于不同层。

## 本课目标与前置

把工具、预算、观察和证据验收连成完整可运行的离线循环。

前置：[46 Multi-Agent 评估：整体任务与协作增益](../05-Multi-Agent/46-Multi-Agent评估.md)；会运行 Python 脚本，理解字典、列表和异常。

## 先把完整路径跑通

项目是本地资料研究助手，回答工具权限和记忆恢复相关问题。没有密钥时使用脚本策略，明确展示搜索、读取、带引用回答的路径；脚本策略是确定性模拟，不冒充真实模型智能。目标不是做万能助手，而是让每一步权限、预算和证据都可解释。真实模型适配在后续独立接入，核心执行规则保持不变。

最小数据集两条资料，搜索只返回 ID 和标题，读取才获得正文并登记已读。最终答案只能引用已读取 ID，未命中返回 no_evidence，预算耗尽返回 budget_exceeded。工具注册只有 search 与 read，没有 shell、任意 URL 或外部发送。这样可以在离线环境验证完整控制，不需要为演示开放主机权限。

每次循环先扣模型步骤预算，获得决策后校验；工具执行前扣调用预算，真实结果写入 observations 和 events。模型说 final 时仍检查引用集合，引用未读内容直接拒绝。错误状态不伪装 done，事件只记录实际发生操作。输入和输出都是结构化对象，后续接 UI、存储与评估更容易。

## 项目文件与边界

完整实现位于 examples/agent-lab/agent_lab.py，测试在同目录 test_agent_lab.py。本课示例从仓库位置定位模块，可以在任何工作目录运行，不需要安装第三方包。正文后续附完整执行核心，读者可逐行查看，不依赖隐藏服务。首次运行先读代码和测试，再改资料，而不是只复制命令看一个成功答案。

ScriptedModel.choose 根据上次结果选择下一步，所以同输入可复现，便于测试执行器。它不能理解同义词或开放问题，搜索也是关键词。若用户问不存在主题，正确结果就是不足，不让模型凭常识补成有证据答案。这个保守行为为后续真实模型提供明确基线。

执行核心还包含 Store 与预览绑定，用于后面恢复与批准实验。它们是教学级实现，事务保护本地修订，但没有提供多租户账户系统或外部恰好一次。项目不会自动访问网络、启动浏览器或运行用户代码；扩展能力前先增加契约与测试，再改工具注册。

## 机制拆解

### 端到端契约

输入问题，输出状态、答案、已读 ID 和事件。每个状态有条件，no_evidence 不带伪造引用，budget_exceeded 保留已做内容，便于界面解释停止。

### 策略替换点

只替换 choose 或新增模型适配器，不绕过 Harness。真实响应先解析与校验，再走相同工具入口；模型供应商差异在适配层处理。

### 证据登记

search 命中不是 read 完成，只有读取才进入 read_ids。最终检查集合是最低保障，语义支持还需要后续评估，不把合法 ID 当事实正确。

### 项目验收

先跑离线正常、无命中、零预算和非法工具，确认边界；再接真实模型做单独实验。测试通过不能写成浏览器或线上服务已验收。

## 完整最小实验

调用真实配套执行核心，检查正常路径和预算路径；模块代码附在本课完整源码部分。

保存为 `examples/agent-lab/lessons/lesson_47.py`。在仓库根目录执行 `py -3 examples/agent-lab/lessons/lesson_47.py`，macOS/Linux 可把 `py -3` 换为 `python3`。下面包含完整脚本，没有省略号或待填函数。Python 标准库实验不连接真实模型，不把模拟决策声称为智能能力或线上验证。

```python
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from agent_lab import run_agent
normal = run_agent("工具权限")
print(normal["status"], normal["read_ids"])
print(normal["answer"])
stopped = run_agent("工具权限", max_steps=0)
print(stopped["status"], len(stopped["events"]))
assert normal["status"] == "done"
assert stopped["status"] == "budget_exceeded"
```

### 输入与预期输出

正常状态 done，已读包含 tools，答案带 [tools]；零预算为 budget_exceeded 且事件数零。

### 逐步读懂结果

这里运行的是项目真实实现，不复制一份可能漂移的伪代码。脚本位置固定找到父目录，便于独立执行。若只复制单课脚本，需同时保存附带核心文件，这是明确项目依赖。

## 边界、失败与什么时候不用

离线策略不是语义模型，关键词未命中不代表资料一定不存在。引用检查只验证已读 ID，还没证明每句支持。增加工具时必须同步白名单、参数、预算和安全测试。

先完成这个小闭环，再扩知识库与模型。若目标只是固定查表，可保留确定性流程，不必为了名叫 Agent 强行增加模型。

## 练习与验收

加入第三条资料，给关键词搜索和引用写测试。让策略故意返回未注册工具和未读引用，必须在副作用之前失败；记录实际执行事件。

不要只记录“运行成功”：先写下本页的输入、期望状态和允许的副作用，再运行正常与失败两个分支。把终端实际输出、错误类型和修正理由放入学习记录；若用真实模型替换模拟函数，要保留同一套执行契约，并增加模型响应校验、使用量、超时及权限日志。模型更换后重跑行为验证，不能把一次离线样例当作不同模型的共同保证。


## 完整执行核心

以下为配套项目实际文件的完整内容。保存到示例目录，运行本页和 README 中命令；代码与实际测试使用同一份实现。

```python
import argparse
import hashlib
import json
import re
import sqlite3
from dataclasses import dataclass
from contextlib import closing


DOCUMENTS = {
    'tools': {'title': '工具权限', 'text': '工具调用必须由宿主校验参数、主体权限和资源范围。'},
    'memory': {'title': '记忆恢复', 'text': '短期任务状态使用检查点恢复；长期事实需要来源、租户与失效规则。'},
}


class Budget:
    def __init__(self, steps=6, calls=4):
        self.steps = steps
        self.calls = calls

    def take_step(self):
        if self.steps <= 0:
            raise RuntimeError('step_budget_exceeded')
        self.steps -= 1

    def take_call(self):
        if self.calls <= 0:
            raise RuntimeError('tool_budget_exceeded')
        self.calls -= 1


class ConflictError(RuntimeError):
    pass


class Harness:
    def __init__(self):
        self.read_ids = set()

    def call(self, name, arguments):
        if not isinstance(arguments, dict):
            raise ValueError('arguments must be an object')
        if name == 'search':
            if set(arguments) != {'query'} or not isinstance(arguments['query'], str):
                raise ValueError('search requires one string query')
            query = arguments['query'].strip()
            if not query or len(query) > 200:
                raise ValueError('query length invalid')
            return [
                {'id': document_id, 'title': document['title']}
                for document_id, document in DOCUMENTS.items()
                if query in document['title'] or query in document['text']
            ]
        if name == 'read':
            if set(arguments) != {'document_id'}:
                raise ValueError('read requires one document_id')
            document_id = arguments['document_id']
            if not isinstance(document_id, str) or document_id not in DOCUMENTS:
                raise ValueError('document not allowed')
            self.read_ids.add(document_id)
            return {'id': document_id, **DOCUMENTS[document_id]}
        raise ValueError('tool not allowed')

    def validate_answer(self, answer):
        citations = set(re.findall(r'\[([a-z]+)\]', answer))
        if not citations or not citations <= self.read_ids:
            raise ValueError('answer cites unread or missing evidence')


class Store:
    def __init__(self, filename):
        self.filename = filename
        with closing(sqlite3.connect(filename)) as connection, connection:
            connection.execute('CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, state TEXT NOT NULL)')

    def save(self, task_id, expected_revision, state):
        serialized = json.dumps(state, ensure_ascii=False)
        with closing(sqlite3.connect(self.filename)) as connection, connection:
            connection.execute('BEGIN IMMEDIATE')
            row = connection.execute('SELECT revision FROM tasks WHERE id=?', (task_id,)).fetchone()
            revision = row[0] if row else 0
            if revision != expected_revision:
                raise ConflictError('stale revision')
            next_revision = revision + 1
            connection.execute('INSERT INTO tasks VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision, state=excluded.state', (task_id, next_revision, serialized))
            return next_revision

    def load(self, task_id):
        with closing(sqlite3.connect(self.filename)) as connection:
            row = connection.execute('SELECT revision, state FROM tasks WHERE id=?', (task_id,)).fetchone()
        return (row[0], json.loads(row[1])) if row else (0, None)


def make_preview(user, content):
    digest = hashlib.sha256(content.encode('utf8')).hexdigest()
    return {'user': user, 'digest': digest, 'operation': 'export_report'}


def approve(preview, user, content):
    return preview == make_preview(user, content)


@dataclass
class ScriptedModel:
    question: str

    def choose(self, results):
        if not results:
            return {'tool': 'search', 'arguments': {'query': self.question}}
        if results[-1]['name'] == 'search':
            hits = results[-1]['value']
            if not hits:
                return {'final': '未找到可用来源。', 'status': 'no_evidence'}
            return {'tool': 'read', 'arguments': {'document_id': hits[0]['id']}}
        document = results[-1]['value']
        return {'final': f"{document['text']} [{document['id']}]", 'status': 'done'}


def run_agent(question, max_steps=6):
    harness = Harness()
    model = ScriptedModel(question)
    budget = Budget(steps=max_steps, calls=4)
    results = []
    events = []
    while True:
        try:
            budget.take_step()
            decision = model.choose(results)
            if 'final' in decision:
                if decision['status'] == 'done':
                    harness.validate_answer(decision['final'])
                events.append({'kind': 'final', 'status': decision['status']})
                return {'status': decision['status'], 'answer': decision['final'], 'read_ids': sorted(harness.read_ids), 'events': events}
            budget.take_call()
            value = harness.call(decision['tool'], decision['arguments'])
            results.append({'name': decision['tool'], 'value': value})
            events.append({'kind': 'tool', 'name': decision['tool']})
        except RuntimeError:
            return {'status': 'budget_exceeded', 'answer': '', 'read_ids': sorted(harness.read_ids), 'events': events}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('question', nargs='?', default='工具权限')
    parser.add_argument('--max-steps', type=int, default=6)
    arguments = parser.parse_args()
    print(json.dumps(run_agent(arguments.question, arguments.max_steps), ensure_ascii=False, indent=2))
```

## 官方参考与继续学习

- [官方参考 1](https://developers.openai.com/api/docs/guides/function-calling)
- [官方参考 2](https://www.anthropic.com/engineering/building-effective-agents)

资料核对日期为 2026-12-04。协议、SDK 和模型能力以使用时的官方版本为准；课程不硬编码名为 latest 的模型，不要求把密钥写进代码。

上一课：[46 Multi-Agent 评估：整体任务与协作增益](../05-Multi-Agent/46-Multi-Agent评估.md)

下一课：[48 项目二：研究助手 Harness 与任务契约](48-研究助手Harness.md)

[阶段目录](./index.md) · [Agent 总路线](../index.md)
