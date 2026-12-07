---
title: "FastAPI路由与请求"
description: "从路径、查询、JSON 和响应模型理解 FastAPI 的 HTTP 适配层与错误契约。"
track: fullstack
stage: "04-后端服务开发"
order: 6
date: 2026-12-07
sources:
  - "https://fastapi.tiangolo.com/tutorial/path-params/"
  - "https://fastapi.tiangolo.com/tutorial/body/"
  - "https://fastapi.tiangolo.com/tutorial/response-model/"
---

# FastAPI路由与请求

## 路由把传输数据交给规则

前置是 HTTP 方法、状态码、Pydantic 和同步路由执行方式。路由由方法与路径共同确定，同一路径可以分别处理 GET 与 POST。函数参数声明告诉 FastAPI 从哪里提取输入：路径中的名称来自路径，普通简单参数常来自查询，模型参数通常来自 JSON 请求体，Header 与 Depends 则需要显式标记。

这些声明减少重复解析，但接口语义仍由开发者负责。GET 应读取资源，POST 可以创建，PATCH 修改部分状态；请求发送成功与业务处理成功需要通过状态码和响应一起判断。客户端不能因为拿到了 JSON 就把 409 当成成功，更不能让所有错误统一返回 200。

## 独立的最小HTTP实验

同步项目依赖后，在示例目录保存 `route_demo.py`。它只做请求与响应演示，不保存任务，也不包含认证；运行 `uv run --locked uvicorn route_demo:app --host 127.0.0.1 --port 13202`，与完整任务服务的 3202 端口分开。

```python
from typing import Annotated
from fastapi import FastAPI, Query
from pydantic import BaseModel, ConfigDict, Field

app = FastAPI()

class PreviewInput(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    title: str = Field(min_length=1, max_length=120)

class PreviewOutput(BaseModel):
    title: str
    characters: int

@app.get("/api/health/live")
def live():
    return {"status": "live"}

@app.post("/api/previews", response_model=PreviewOutput, status_code=201)
def preview(payload: PreviewInput):
    return {"title": payload.title, "characters": len(payload.title), "internal": "hidden"}

@app.get("/api/pages/{page}")
def read_page(page: int, limit: Annotated[int, Query(ge=1, le=50)] = 10):
    return {"page": page, "limit": limit}
```

另开终端发送 `Invoke-RestMethod http://127.0.0.1:13202/api/pages/2?limit=3`，得到 page 为 2、limit 为 3。向 previews 提交 `{"title":"API"}`，预期 201，响应只有 title 和 characters，不含 internal。把 page 改为 abc、limit 改为 100 或 title 改为数字，都得到 422。JSON 提交示例：

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:13202/api/previews -ContentType application/json -Body '{"title":"API"}'
```

## 声明也形成文档

开发环境访问 `/docs` 可查看交互式 OpenAPI 页面，`/openapi.json` 是机器可读契约。模型声明同时影响输入校验、响应序列化和文档，但文档不会自动知道事务、归属或幂等重放规则；这些行为仍要用文字与测试补充。示例里的响应模型有意过滤内部字段，帮助观察对外结构为何应独立声明。

HTTP 请求体先经历 JSON 语法解析，再经历模型验证。格式错误与合法 JSON 中的非法字段都可能返回 422，但 detail 的位置不同。业务状态冲突返回 409，缺少身份返回 401，数据库暂时不可用返回 503。这些分类让客户端决定修正输入、重新登录、重新读取或稍后重试，而不是比较错误句子的内容。

## 与完整项目连接

真正的 WorkspaceHub 使用应用工厂组织生命周期，任务响应为 `{task}` 或 `{tasks}`；创建需要 Idempotency-Key，归属由依赖提供，SQLite 操作在仓储中完成。小实验没有这些能力，不应把预览接口当成任务 API，也不能直接替换原 Vue 项目所需的 jobs 与 search 接口。

查询参数适合筛选和分页，敏感凭据应通过授权头传递，避免出现在 URL 日志。输入长度约束也不代替请求体读取限制。生产发布还要决定文档是否开放、错误格式、请求标识与日志脱敏，不能只凭 `/docs` 能点通就认定服务已经具备生产运维能力。

声明顺序还会影响路径匹配。固定路径应先于容易覆盖它的动态路径定义，例如先注册 `/tasks/summary`，再注册 `/tasks/{task_id}`，并让参数验证匹配产品语义。接口改名、响应字段增删和默认值变化都是客户端需要感知的契约变更，应和调用方、测试及文档一起更新。

## 练习与验收

在文档页和命令行分别发送合法与非法请求，记录状态码、响应字段和错误位置。给输出模型增加一个明确公开字段，并观察声明与返回值不一致时发生什么。验收需要能定位每个参数的来源，并解释为什么响应过滤、身份验证和数据库事务是三道不同的边界。

## 官方参考

[路径参数](https://fastapi.tiangolo.com/tutorial/path-params/)、[请求体](https://fastapi.tiangolo.com/tutorial/body/) 与 [响应模型](https://fastapi.tiangolo.com/tutorial/response-model/) 展示框架的提取与序列化规则。

[返回Python路线](./index.md) · [下一篇：Depends依赖与资源](./07-Depends依赖与资源.md)
