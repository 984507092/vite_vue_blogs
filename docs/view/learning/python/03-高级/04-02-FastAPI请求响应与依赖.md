---
title: "FastAPI请求响应与依赖"
description: "Python 高级：FastAPI请求响应与依赖，含原资料示例、练习与排错线索。"
stage: "03-高级"
source: "D:/study/小满zs/Python Agent/docs/高级/04-Web开发.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# FastAPI请求响应与依赖

<MechanismDiagram id="python-fastapi-yield-dependency" title="FastAPI yield 依赖：资源清理时点取决于 scope 与版本" />

**读图：** 依赖在 yield 前取得资源，提供值给 endpoint。支持显式 scope 的版本中，function scope 在处理函数返回后、响应发送前退出；request scope 可覆盖响应发送，适合仍需资源的流式过程。两条分支是不同配置，不会在一次请求同时执行；具体默认与历史行为需核对已安装版本。异常展开仍应清理并传播正确原因，后台任务需建立自己的资源，不能延用已结束请求的会话。

<MechanismDiagram id="python-asgi-request-lifecycle" title="ASGI HTTP：scope、receive 和 send 连接应用与服务器" />

**读图：** 服务器解析连接与 HTTP，为一次请求创建 scope 并调用 ASGI 应用；应用通过 receive 取得可能分块的正文事件，经路由、解析校验和依赖处理进入 endpoint，再用 send 发出响应开始与正文。右列断开是单独事件，长任务还要由应用传播取消并清理。箭头表示协议事件交接，不是一次 receive 就有完整 JSON；HTTP scope 通常是一条请求，不能把复用连接当共享用户上下文。

> **来源说明**：本页整理自用户提供的本地资料「高级/04-Web开发.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 4 页：[HTTP与REST](04-01-HTTP与REST.md) · [FastAPI请求响应与依赖](04-02-FastAPI请求响应与依赖.md) · [中间件文件与鉴权](04-03-中间件文件与鉴权.md) · [接口测试与Web验收](04-04-接口测试与Web验收.md)。所有正文均保留；本页对应原稿第 89–333 行。

## 本页跟学准备

**目标与概念**：理解“FastAPI请求响应与依赖”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：先完成[HTTP与REST](04-01-HTTP与REST.md)，本页延续同一个来源文件的代码与术语。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

### 来源前置上下文

> 一句话：解决「功能只能在本机用脚本跑，别人无法调用」的问题，用 FastAPI 把 Python 函数变成有类型校验、自动文档、可测试的 HTTP 接口。

## 原稿知识点与操作

## 4. 为什么选 FastAPI

FastAPI 站在 Starlette（ASGI 与路由）、Pydantic（校验与序列化）、uvicorn（ASGI 服务器）之上。核心收益：类型注解即校验、内置 OpenAPI 文档、原生异步、编辑器补全友好。

| 维度 | FastAPI | Flask | Django |
|---|---|---|---|
| 定位 | API 优先的微框架 | 轻量通用框架 | 全家桶框架 |
| 数据校验 | Pydantic 内置 | 需 marshmallow 等 | Form / DRF Serializer |
| 自动文档 | 内置 `/docs` 与 OpenAPI | 需 flasgger 等 | 需 drf-spectacular 等 |
| 异步 | 原生 ASGI，同步异步均可 | 2.x 起支持，生态偏同步 | 3.x 起支持，ORM 偏同步 |
| 性能 | 异步 ASGI 吞吐高 | 同步 WSGI 中等 | 较重，中等 |
| 适合 | 前后端分离 API、微服务 | 小工具、原型 | 内容站、后台系统 |

真实接口大部分时间在等数据库和外部服务，选型不要只看基准数字，还要看团队熟悉度和生态。

## 5. 环境准备与第一个接口

Windows 下 `python` 指向 2.7，统一用 `py`：

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install fastapi uvicorn
py -m pip install python-multipart httpx pytest
```

`python-multipart` 用于文件上传和表单，`httpx` 是 `TestClient` 的依赖。新建 `main.py`：

```python
from fastapi import FastAPI

app = FastAPI(title="Todo API", version="0.1.0")
@app.get("/")
def read_root() -> dict:
    return {"message": "Hello FastAPI"}
```
启动 `py -m uvicorn main:app --reload`，`main` 是文件名，`app` 是实例名，`--reload` 只用于开发。打开 `http://127.0.0.1:8000/docs` 是 Swagger UI，`/redoc` 是另一种文档，`/openapi.json` 是机器可读契约。

## 6. 路径参数与查询参数

以下片段都加在同一个 `main.py` 里，`app` 已存在。

```python
from typing import Annotated
from fastapi import Path, Query

@app.get("/todos/{todo_id}")
def get_todo(todo_id: Annotated[int, Path(ge=1)], detail: bool = False) -> dict:
    return {"todo_id": todo_id, "detail": detail}

@app.get("/todos")
def list_todos(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
    done: Annotated[bool | None, Query()] = None,
) -> dict:
    return {"skip": skip, "limit": limit, "done": done}
```

`/todos/3?detail=true` 返回 `{"todo_id": 3, "detail": true}`；`/todos/abc` 返回 422；`detail` 不传就是 `False`；查询参数 `true`、`1`、`yes`、`on` 都转成 `True`；`/todos?limit=101` 也返回 422。

## 7. 请求体

参数类型是 `BaseModel` 子类时，FastAPI 从请求体 JSON 解析。`Field` 负责约束：

```python
from pydantic import BaseModel, Field
class TodoCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    done: bool = Field(default=False)
    tags: list[str] = Field(default_factory=list)
@app.post("/todos", status_code=201)
def create_todo(payload: TodoCreate) -> dict:
    return {"id": 1, **payload.model_dump()}
```

请求 `{"title": "学习 FastAPI", "tags": ["python"]}`，`done` 自动补 `False`。常用约束：`min_length`/`max_length` 字符串长度，`ge`/`le` 数值范围，`pattern` 正则，`default_factory=list` 避免可变默认值共享。嵌套模型和列表请求体：

```python
class Address(BaseModel):
    city: str
    street: str

class OrderCreate(BaseModel):
    address: Address
    items: list[TodoCreate] = Field(min_length=1, max_length=100)

@app.post("/orders")
def create_order(payload: OrderCreate) -> dict:
    return {"city": payload.address.city, "count": len(payload.items)}
```

嵌套模型的校验错误带完整路径，如 `["body", "address", "city"]`。批量接口用 `OrderCreate` 包一层，以后加分页、幂等键有地方放。

## 8. 响应

`response_model` 决定响应结构和字段过滤，`status_code` 决定状态码：

```python
from datetime import datetime
from pydantic import ConfigDict
class TodoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    done: bool
    created_at: datetime

@app.get("/todos/{todo_id}/out", response_model=TodoOut)
def get_one(todo_id: int) -> dict:
    return {"id": todo_id, "title": "学习 FastAPI", "done": False,
            "created_at": datetime.now(), "internal_note": "不会出现在响应里"}
```
返回字典时，FastAPI 用 `response_model` 校验并丢掉多余字段；返回 Pydantic 模型则直接序列化。**涉及敏感字段必须声明 `response_model`**，否则 `password_hash` 会原样返回。排除字段：

```python
class UserOut(BaseModel):
    id: int
    name: str
    password_hash: str = Field(exclude=True)      # 永远不输出
@app.get("/me", response_model=UserOut, response_model_exclude={"password_hash"})
def me() -> dict:
    return {"id": 1, "name": "小明", "password_hash": "xxx"}
```

`response_model_exclude_none=True` 去掉值为 `None` 的字段，`exclude_unset=True` 只输出客户端传过的字段，适合 PATCH 回显。

## 9. 错误处理

主动报错用 `HTTPException`：

```python
from fastapi import HTTPException

@app.get("/todos/{todo_id}/detail")
def detail(todo_id: int) -> dict:
    raise HTTPException(status_code=404, detail=f"Todo {todo_id} 不存在")
```

业务异常与 HTTP 解耦，再统一翻译，service 层就不用 import FastAPI：

```python
from fastapi import Request
from fastapi.responses import JSONResponse
class NotFoundError(Exception):
    pass

@app.exception_handler(NotFoundError)
async def handle_not_found(request: Request, exc: NotFoundError) -> JSONResponse:
    return JSONResponse(status_code=404, content={"detail": str(exc)})
```

参数校验失败默认 422，结构固定：

```json
{
  "detail": [{
    "type": "string_too_short",
    "loc": ["body", "title"],
    "msg": "String should have at least 1 character",
    "input": ""
  }]
}
```

`loc` 是出错位置。前端只认 400 时，用 `RequestValidationError` 异常处理器把它改写成 400。

## 10. 依赖注入

`Depends` 解决「多个接口需要同一段准备逻辑」。三类常见用途：共享参数、鉴权、数据库会话。

```python
from fastapi import Depends
def pagination(skip: int = 0, limit: int = Query(10, le=100)) -> dict:
    return {"skip": skip, "limit": limit}
@app.get("/pagination-demo")
def page_todos(page: dict = Depends(pagination)) -> dict:
    return page
```

带 `yield` 的依赖做清理，即使接口抛异常也会执行 `finally`，接口参数写 `db: dict = Depends(get_db)` 即可：

```python
def get_db():
    db = {"closed": False}
    try:
        yield db
    finally:
        db["closed"] = True
```

鉴权也是依赖：

```python
from fastapi import Header
def get_current_user(authorization: str = Header(default="")) -> str:
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=401, detail="缺少 Bearer token")
    return token
```

测试时覆盖依赖，不用真连数据库。覆盖的 key 必须是同一个函数对象：

```python
app.dependency_overrides[pagination] = lambda: {"skip": 0, "limit": 5}
client.get("/pagination-demo")
app.dependency_overrides.clear()
```

真实项目 `2-todo-api/app/api/deps.py` 把「用哪个仓库」做成依赖，测试里替换成干净实例，用例之间互不影响。

## 11. APIRouter 拆分路由

单文件超过 300 行就该拆。真实项目 `2-todo-api` 按 `main.py`、`api/routes`、`schemas`、`services`、`repositories` 分层。

`app/api/routes/todos.py`：

```python
from fastapi import APIRouter, Depends
from app.api.deps import get_todo_service
from app.schemas.todo import TodoOut
from app.services.todo_service import TodoService
router = APIRouter(prefix="/todos", tags=["todos"])

@router.get("", response_model=list[TodoOut], summary="任务列表")
def list_todos(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
    service: TodoService = Depends(get_todo_service),
):
    return service.list_todos(skip, limit)
```

`app/main.py` 只负责组装，`prefix` 叠加后最终路径是 `/api/v1/todos`，`tags` 决定 Swagger 分组：

```python
from app.api.routes import todos
app.include_router(todos.router, prefix="/api/v1")
```

拆分后路由只管 HTTP，业务在 service，数据访问在 repository，测试可分别替换。

> 路由机制本身（prefix 拼接规则、注册顺序、路径匹配优先级、组级依赖、路由分组与版本化）在 [09-路由与APIRouter.md](09-路由与APIRouter.md) 里单独展开。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“FastAPI请求响应与依赖”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[HTTP与REST](04-01-HTTP与REST.md)
- 下一知识点：[中间件文件与鉴权](04-03-中间件文件与鉴权.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
