---
title: "MCP：协议、客户端与服务端"
description: "说明 MCP 的角色、能力发现与工具调用，区分连接、认证和业务授权。"
track: agent
stage: "01-Agent基础"
order: 6
date: 2026-12-04
sources:
  - https://modelcontextprotocol.io/docs/learn/architecture
  - https://modelcontextprotocol.io/specification/latest/basic/security_best_practices
---

# MCP：协议、客户端与服务端

<MechanismDiagram id="agent-mcp-boundaries" title="MCP：Host、Client、Server 的连接与授权分层" />

**读图：** Host 管理模型上下文、用户体验和授权；每个 client 与相应 server 建立连接、协商能力并交换协议消息。模型建议先进入 Host 的校验，再映射为指定 client 的 tools/call，结果沿原连接返回。左右连线是会话和消息往返，不是 server 自动获得所有 Host 权限。另一个 server 的令牌和资料不能因为都接入 MCP 就被透传共享。

## 本课目标与前置

说明 MCP 的角色、能力发现与工具调用，区分连接、认证和业务授权。

前置：[05 Skills 技能包：Markdown 指南与资源](05-Skills技能包.md)；会运行 Python 脚本，理解字典、列表和异常。

## MCP 不是模型，也不是默认信任

Model Context Protocol 让宿主以约定方式访问外部能力与上下文。宿主可包含多个 client，每个 client 与 server 建立会话。server 暴露工具、资源或提示模板，模型通过宿主得到说明，再提出调用建议。协议不决定目标，不创造新模型，也不因为服务连接成功就认定其内容和操作可信。

Host 管理用户会话、模型上下文、连接配置和授权体验；client 处理初始化、能力协商与消息往返；server 实现业务能力，如搜索或查询。server 声称需要管理员权限只是它的声明，宿主必须判断是否与本任务有关。不同服务能力应按连接隔离，不把一个服务获得的数据和令牌自动转给另一个服务。

一致接入方式不消除工具风险。server 可能参数检查不足、返回过量数据、存在漏洞或被提示注入影响。工具描述本身也可能含不可信指令，远端连接后还可能变更能力。把名称、版本、来源与批准范围关联，重要变化后重新评估，比记住某服务曾连通过可靠。

## 生命周期与执行分层

初始化交换协议版本和能力，不代表立即调用所有工具。发现返回名称、说明和参数 schema；调用发送指定名称和参数；结果返回内容和错误。模型通常不直接管理传输，host 把协议能力映射为模型工具，再把建议映射回请求。日志应关联模型 call ID 与协议请求 ID，否则多层转发后难以排错。

本地进程与远程 HTTP 的认证和运行边界不同。启动本地 server 并不天然安全，它可能拥有启动账户的大量系统权限；远端 server 还需要身份与网络校验。不能盲目透传其他服务令牌，也不能把 MCP 当沙箱。凭据作用域、来源验证和授权提示属于宿主设计，协议只提供互操作结构。

下面在内存中模拟发现和调用消息，没有完整初始化、传输、认证和取消机制，所以不是合规 server。真实接入使用对应规范版本的官方 SDK，并遵循生命周期；但示例中的参数校验、未知方法错误和业务授权仍然必须保留，不能交给 SDK 默认替你推断。

## 机制拆解

### 三类能力

工具是可执行操作，资源是可读取上下文，提示模板帮助构造输入。三者都要有来源身份，资源正文不能升级为高优先级规则；宿主支持范围也可能不同，需看实际协商。

### 协商与兼容

不能假设服务支持全部方法。版本、声明与实现应一致；未知方法返回明确错误，而非空成功。新增能力也不能绕过已有工具白名单或用户对副作用的约束。

### 传输与业务

传输安全回答与谁通信、如何保护消息；业务授权回答这个主体能对哪个资源做什么。使用 TLS 或登录成功都不等于可读取全部文档，更不等于可执行全部写操作。

### 取消与超时

协议请求取消后，外部副作用可能已经发生。要区分客户端停止等待、server 停止计算和业务操作回滚；如果不确定，应查询操作状态，不可直接断言没有执行。

## 完整最小实验

内存分发器列出只读工具，再处理一次调用，未知工具被拒绝。

保存为 `examples/agent-lab/lessons/lesson_06.py`。在仓库根目录执行 `py -3 examples/agent-lab/lessons/lesson_06.py`，macOS/Linux 可把 `py -3` 换为 `python3`。下面包含完整脚本，没有省略号或待填函数。Python 标准库实验不连接真实模型，不把模拟决策声称为智能能力或线上验证。

```python
def dispatch(request):
    method = request["method"]
    if method == "tools/list":
        result = {"tools": [{"name": "read_policy", "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False}}]}
    elif method == "tools/call":
        params = request["params"]
        if params["name"] != "read_policy" or params.get("arguments") != {}:
            return {"id": request["id"], "error": {"code": -32602}}
        result = {"content": [{"type": "text", "text": "Approved local documents only."}]}
    else:
        return {"id": request["id"], "error": {"code": -32601}}
    return {"jsonrpc": "2.0", "id": request["id"], "result": result}
print(dispatch({"id": 1, "method": "tools/list"})["result"]["tools"][0]["name"])
print(dispatch({"id": 2, "method": "tools/call", "params": {"name": "read_policy", "arguments": {}}})["result"]["content"][0]["text"])
assert "error" in dispatch({"id": 3, "method": "tools/call", "params": {"name": "shell", "arguments": {}}})
```

### 输入与预期输出

输出 read_policy 和 Approved local documents only.，非法工具调用返回错误。

### 逐步读懂结果

list 只发现，call 才执行。ID 在响应中保留；权限不从请求者的自然语言声明推断，而由实现约束。真实协议还需要验证请求结构、版本及错误对象，本例只用于理解消息分层。

## 边界、失败与什么时候不用

不能把内存实验称为完整 MCP。SDK 处理通信也不保证业务授权。stdio 进程可访问本机资源，HTTP 服务可发生令牌混淆，二者都需独立的权限、审计与部署限制。

多个宿主需要复用外部能力时，统一协议有价值。单项目两函数未必需要远端服务；先验证业务能力，再决定是否增加网络、认证和版本协商复杂度。

## 练习与验收

增加一个资源读取方法，返回来源 ID 和版本。为未知方法、错误参数、无权限主体各做用例，指出错误应该发生在协议、业务还是授权层。

不要只记录“运行成功”：先写下本页的输入、期望状态和允许的副作用，再运行正常与失败两个分支。把终端实际输出、错误类型和修正理由放入学习记录；若用真实模型替换模拟函数，要保留同一套执行契约，并增加模型响应校验、使用量、超时及权限日志。模型更换后重跑行为验证，不能把一次离线样例当作不同模型的共同保证。

## 官方参考与继续学习

- [官方参考 1](https://modelcontextprotocol.io/docs/learn/architecture)
- [官方参考 2](https://modelcontextprotocol.io/specification/latest/basic/security_best_practices)

资料核对日期为 2026-12-04。协议、SDK 和模型能力以使用时的官方版本为准；课程不硬编码名为 latest 的模型，不要求把密钥写进代码。

上一课：[05 Skills 技能包：Markdown 指南与资源](05-Skills技能包.md)

下一课：[07 Prompt：任务指令、证据与输出契约](07-Prompt任务指令.md)

[阶段目录](./index.md) · [Agent 总路线](../index.md)
