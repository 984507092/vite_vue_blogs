# AI 与 Agent 学习项目

核验日期：2026-12-04。离线主线仅使用 Python 3.11+ 标准库；在线模型和 LangGraph 是显式启用的可选部分。

## 开始

在仓库根目录打开 PowerShell：

```powershell
cd examples/ai-learning
py -3 -m venv .venv
.venv\Scripts\Activate.ps1
python --version
python kb.py "RAG 如何检索并引用资料"
python research.py "Agent 工具与安全边界"
python -m unittest discover -s tests -v
```

系统如果将 `python` 指向 2.7，先使用 `py -3`；无需为了运行本例更改全局 Python。激活受策略限制时，直接调用 `.venv\Scripts\python.exe`。

离线问答返回 `mode=offline`、来源片段和引用；离线研究返回 `mode=offline-workflow`。这两种模式都不声称生成式回答或模型自主规划。资料目录为 `data/`，支持 UTF-8 Markdown。检索是简化 BM25，中文双字分词只用于教学。

## HTTP 接口

```powershell
python api.py --port 8766
```

另一个终端：

```powershell
Invoke-RestMethod http://127.0.0.1:8766/health
$body = @{ question = 'RAG 检索与引用' } | ConvertTo-Json
Invoke-RestMethod http://127.0.0.1:8766/ask -Method Post -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body))
```

`POST /ask` 仅接受 `question` 字段，最大请求体 16 KB，问题最多 500 字符。只监听本机；`http.server` 教学服务没有公开部署需要的身份认证、流量控制、TLS 与多用户隔离。

## 在线 Responses API

```powershell
$env:OPENAI_API_KEY = '在本机填写自己的密钥'
$env:AI_MODEL = '账户可用的模型名称'
python kb.py 'RAG 是什么' --live
python research.py 'Agent 如何校验工具权限' --live
```

`gateway.py` 使用标准库 HTTPS 请求官方 `/v1/responses`。在线模式会消耗额度；默认模型来自 `AI_MODEL`，其次 `OPENAI_MODEL`，不硬编码模型。结构化输出与工具调用要求所选模型支持相应能力。密钥不会打印或写入日志。

问答校验结构字段与引用 id；研究助手仅提供 `search_notes`、`read_note` 两个只读工具，有步骤、次数和总时限预算。外部资料只能成为数据。结构校验和白名单不保证摘要每个事实都正确，仍需问题集和人工抽查。

## 可选框架实验

```powershell
python -m pip install -r requirements-optional.txt
python graph_demo.py 'RAG 检索'
python -m pip freeze > installed-versions.txt
```

`graph_demo.py` 使用 `StateGraph`、条件边和 `InMemorySaver`，无需模型密钥。内存检查点只在当前进程有效，不等于持久化数据库。可选依赖给出主版本范围，安装后记录实际版本；本项目不将这些 Python 依赖加入网站 package.json。

## 官方核验来源

- [Responses 文本生成](https://developers.openai.com/api/docs/guides/text)
- [结构化输出](https://developers.openai.com/api/docs/guides/structured-outputs)
- [函数调用](https://developers.openai.com/api/docs/guides/function-calling)
- [LangChain](https://docs.langchain.com/oss/python/langchain/overview)
- [LangGraph](https://docs.langchain.com/oss/python/langgraph/overview)
- [检查点与存储](https://docs.langchain.com/oss/python/langgraph/persistence)
- [MCP 架构](https://modelcontextprotocol.io/docs/learn/architecture)
