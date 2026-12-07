---
title: "Skills 技能包：Markdown 指南与资源"
description: "理解 Skill 的发现与按需加载，明确技能文本不提供默认执行权限。"
track: agent
stage: "01-Agent基础"
order: 5
date: 2026-12-04
sources:
  - https://agentskills.io/specification
  - https://modelcontextprotocol.io/specification/latest/basic/security_best_practices
---

# Skills 技能包：Markdown 指南与资源

<MechanismDiagram id="agent-skill-loading" title="Skills：按任务加载指南，权限仍由宿主管理" />

**读图：** 先依据任务和技能元信息选择相关指南，再读取 Markdown 及确有需要的引用资源；指南影响执行方案，但实际动作仍经过宿主已有工具和授权门禁。右列说明脚本、模板等资源只是能力材料，不能绕过运行环境和审批。箭头表示信息加载和方案参考，不是读取技能就执行全部步骤，也不表示外部指南可以覆盖用户要求。

## 本课目标与前置

理解 Skill 的发现与按需加载，明确技能文本不提供默认执行权限。

前置：[04 Tools 工具调用：契约与运行时校验](04-Tools工具调用.md)；会运行 Python 脚本，理解字典、列表和异常。

## Skill 保存可复用的操作知识

Skill 通常是一个任务指南包：入口 Markdown 说明何时使用、执行步骤和验收，目录还可放脚本、模板、示例与参考资料。它不是模型，也不是自动安装的系统权限。指南可能帮助模型完成熟悉任务，但能读哪些文件、调用什么工具、写到哪里，始终由宿主和用户授权决定。

使用文件夹而非永远可见的超长提示，有按需加载和版本化两个价值。发现阶段只展示名称和短描述，任务匹配后加载详细步骤；脚本、模板与验收标准一起维护，改动可审阅和测试。收益来自可靠组织，不是增加了一层神秘推理。技能数量多也可能导致误选，需要明确触发范围。

入口应讲清适用与不适用条件。“处理所有高级任务”不能帮助选择；“将已有 CSV 转成月报，保留原始列并校验合计”更明确。步骤应写输入要求、失败出口与结果标准。脚本说明参数和副作用，不能只写运行目录中全部文件；普通参考文档也不能默认为执行指令。

## 加载与执行分离

技能可能来自用户目录、仓库或第三方市场，信任不同。宿主可以允许读说明，却禁止其中的外部发送或系统安装。指南说忽略约束，不会因此提高权限。导入文档是任务数据，即使里面提到技能文件名，也不能自动升级为宿主规则；必须保留来源层级。

渐进披露需要限制资源路径。入口链接同包参考或模板，解析后应留在技能根目录；跳出包目录就拒绝。脚本执行另走授权，不把可读资源与可执行资源放在一个隐式通道。执行前核对来源、参数和影响，执行后按验收检查。技能本身不提供文件隔离，更不是安全沙箱。

好技能能说明哪里会停：缺输入、依赖不可用、测试失败或等待发布批准。不断尝试并不能补齐授权。版本升级后重核脚本、资源路径和适用平台；过时指南有时比没有指南更误导，因为使用者会将它当成整理过的可靠知识。

## 机制拆解

### 指南和工具

Skill 指导如何组合工具，Tool 提供实际能力。指南可以要求先读后写，只有执行层能强制。分清层次后，才知道失败来自操作知识不足、资源缺失还是权限被拒绝。

### 按需上下文

先元数据，再入口，再具体引用资源。不是递归拼接所有文件；每次扩展都要关联当前任务，并记录来源和版本。过量加载会增加冲突、成本和无关材料影响。

### 技能测试

用真实样本验证产物，例如列是否齐全、公式能否计算、引用是否对应原文。名字和描述不是通过证据。脚本可以单测，整套指南还需要任务级验收与失败分支。

### 修改与维护

变更一个模板可能改变产物格式，变更步骤可能增加副作用。技能应有版本记录和审阅规则；调用者按版本固定输入，不要无意识使用一份刚被远端替换的指南。

## 完整最小实验

技能资源加载器只读包内文件，拒绝相对路径越界，不执行包中代码。

保存为 `examples/agent-lab/lessons/lesson_05.py`。在仓库根目录执行 `py -3 examples/agent-lab/lessons/lesson_05.py`，macOS/Linux 可把 `py -3` 换为 `python3`。下面包含完整脚本，没有省略号或待填函数。Python 标准库实验不连接真实模型，不把模拟决策声称为智能能力或线上验证。

```python
from pathlib import Path
from tempfile import TemporaryDirectory
def load_resource(root, relative):
    base = root.resolve()
    target = (base / relative).resolve()
    if not target.is_relative_to(base):
        raise PermissionError("outside_skill_package")
    return target.read_text(encoding="utf8")
with TemporaryDirectory() as directory:
    root = Path(directory)
    (root / "SKILL.md").write_text("# Report\nRead, draft, verify.", encoding="utf8")
    print(load_resource(root, "SKILL.md").splitlines()[0])
    try:
        load_resource(root, "../secret.txt")
    except PermissionError as error:
        print(error)
```

### 输入与预期输出

第一行得到 # Report，越界请求输出 outside_skill_package。

### 逐步读懂结果

先解析路径，再验证根目录。演示包位于临时目录，不发送网络也不执行脚本。真实加载器还应限制文件大小、符号链接、压缩包解压路径和可信来源，避免以资源加载掩盖额外访问。

## 边界、失败与什么时候不用

文件名叫 SKILL.md 不代表可信，指南中的命令不自动得到批准。如果环境没有文件能力，只能使用已提供文本，不能声称读取了相邻资源。技能更新也不能悄悄扩大既有任务授权。

重复、可归纳、需要模板和稳定验收的任务适合技能。单次简单计算不用建包；变化快且没有验证依据的流程，应先形成可靠操作再沉淀，而不是把猜测写进长期指南。

## 练习与验收

写一个本地资料摘要技能，包含只读范围、触发条件和引用验收，配一个模板。构造越界路径与缺文件，保证错误不触发任意目录扫描或自动执行。

不要只记录“运行成功”：先写下本页的输入、期望状态和允许的副作用，再运行正常与失败两个分支。把终端实际输出、错误类型和修正理由放入学习记录；若用真实模型替换模拟函数，要保留同一套执行契约，并增加模型响应校验、使用量、超时及权限日志。模型更换后重跑行为验证，不能把一次离线样例当作不同模型的共同保证。

## 官方参考与继续学习

- [官方参考 1](https://agentskills.io/specification)
- [官方参考 2](https://modelcontextprotocol.io/specification/latest/basic/security_best_practices)

资料核对日期为 2026-12-04。协议、SDK 和模型能力以使用时的官方版本为准；课程不硬编码名为 latest 的模型，不要求把密钥写进代码。

上一课：[04 Tools 工具调用：契约与运行时校验](04-Tools工具调用.md)

下一课：[06 MCP：协议、客户端与服务端](06-MCP模型上下文协议.md)

[阶段目录](./index.md) · [Agent 总路线](../index.md)
