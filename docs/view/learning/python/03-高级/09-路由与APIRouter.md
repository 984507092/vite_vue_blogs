---
title: "路由与 APIRouter"
description: "Python 高级：路由与 APIRouter，含原资料示例、练习与排错线索。"
stage: "03-高级"
source: "D:/study/小满zs/Python Agent/docs/高级/09-路由与APIRouter.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

> **来源说明**：本页整理自用户提供的本地资料「高级/09-路由与APIRouter.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。

# 09 路由与 APIRouter

<MechanismDiagram id="python-asgi-request-lifecycle" title="ASGI HTTP：scope、receive 和 send 连接应用与服务器" />

**读图：** 服务器解析连接与 HTTP，为一次请求创建 scope 并调用 ASGI 应用；应用通过 receive 取得可能分块的正文事件，经路由、解析校验和依赖处理进入 endpoint，再用 send 发出响应开始与正文。右列断开是单独事件，长任务还要由应用传播取消并清理。箭头表示协议事件交接，不是一次 receive 就有完整 JSON；HTTP scope 通常是一条请求，不能把复用连接当共享用户上下文。

> 一句话：解决「接口多了以后，路由怎么组织、怎么注册、为什么请求会打到错误的函数」的问题——把 FastAPI 的路由机制从 URL 匹配到代码分层讲透。

---

## 1. 路由到底是什么

路由就是一张**映射表**：

```
(请求方法, URL 路径)  →  处理函数
GET  /todos        →  list_todos()
POST /todos        →  create_todo()
GET  /todos/1      →  get_todo(1)
```

FastAPI 启动时会把这些映射收集起来，形成应用的路由表。请求进来后，Starlette 按顺序逐条匹配：**方法和路径都对上**，就调用对应函数；路径对上但方法不对，返回 405；一条都没匹配上，返回 404。

```python
from app.main import app

spec = app.openapi()
for path, operations in spec["paths"].items():
    print(sorted(operations.keys()), path)

# ['get'] /health
# ['get', 'post'] /todos
# ['delete', 'get', 'patch'] /todos/{todo_id}
```

用 `app.openapi()["paths"]` 查看注册结果是最稳的方式，因为它就是 `/docs` 的数据来源。

> 版本提醒：在较新的 FastAPI（如 0.165）里，直接遍历 `app.routes` 会看到 `_IncludedRouter` 对象——通过 `include_router` 注册的路由被延迟展开，没有 `.path` 属性，`route.path` 会抛 `AttributeError`。所以排查路由时不要用 `app.routes`，用 `app.openapi()`。

---

## 2. 三层结构：应用 → 路由组 → 接口

FastAPI 的路由是三层：

```
FastAPI 应用 (app)
│
├── APIRouter 分组 1：prefix="/todos", tags=["todos"]
│     ├── @router.get("")          → GET /todos
│     ├── @router.post("")         → POST /todos
│     └── @router.get("/{id}")     → GET /todos/{id}
│
├── APIRouter 分组 2：prefix="/users", tags=["users"]
│     └── @router.get("")          → GET /users
│
└── @app.get("/health")            → GET /health（不分组，直接挂在应用上）
```

| 层 | 对象 | 作用 |
|---|---|---|
| 应用 | `FastAPI()` | 最外层容器，最终对外提供服务的对象 |
| 分组 | `APIRouter()` | 把一组接口打包，统一加前缀、标签、依赖 |
| 接口 | `@router.get(...)` | 一个具体的「方法 + 路径 → 函数」 |

小项目可以只用 `@app.get`，但**接口一多必须用 APIRouter 拆**，否则 `main.py` 会变成几千行的注册表。

---

## 3. 最小路由与装饰器的本质

```python
# main.py
from fastapi import FastAPI

app = FastAPI()


@app.get("/")
def root():
    return {"hello": "world"}
```

关键理解：`@app.get("/")` **不会执行函数**，它做的是「登记」——

```python
# 装饰器等价于这两步
def root():
    return {"hello": "world"}

app.get("/")(root)      # 把 root 注册到路由表，返回的还是 root
```

所以：

- 函数里写 `print` 不会在启动时输出，只有请求到达才执行
- 函数名可以随便改，但路径一旦定了就是对外契约
- 同一个函数可以注册到多个路径（复用处理逻辑）

### 路径操作装饰器一览

| 装饰器 | 等价写法 | 用途 |
|---|---|---|
| `@app.get(path)` | `@app.api_route(path, methods=["GET"])` | 查询 |
| `@app.post(path)` | 同上 | 创建 |
| `@app.put(path)` | 同上 | 全量更新 |
| `@app.patch(path)` | 同上 | 部分更新 |
| `@app.delete(path)` | 同上 | 删除 |
| `@app.head(path)` | 同上 | 只取响应头 |
| `@app.options(path)` | 同上 | 预检 / 能力查询 |
| `@app.api_route(path, methods=[...])` | — | 一个函数处理多种方法 |

```python
@app.api_route("/ping", methods=["GET", "HEAD"])
def ping():
    return {"pong": True}
```

### 装饰器的常用参数

| 参数 | 作用 | 示例 |
|---|---|---|
| `path` | 路径，必须以 `/` 开头（router 下的相对路径除外） | `"/{todo_id}"` |
| `response_model` | 响应体的模型，用于校验和文档 | `TodoOut` |
| `status_code` | 成功时的默认状态码 | `201`、`204` |
| `tags` | 文档分组 | `["todos"]` |
| `summary` | 接口短标题（显示在 /docs） | `"创建任务"` |
| `description` | 长描述，支持 Markdown | `"标题必填，长度 1-100"` |
| `deprecated` | 标记废弃 | `True` |
| `responses` | 补充其他状态码的文档 | `{404: {"description": "不存在"}}` |
| `name` | 反向查找用的名字 | `"create_todo"` |
| `operation_id` | OpenAPI 里的唯一标识 | `"createTodo"` |

---

## 4. 路径参数

### 4.1 基本写法

```python
@app.get("/todos/{todo_id}")
def get_todo(todo_id: int):
    return {"id": todo_id}
```

规则：

- `{}` 里的名字**必须**和函数参数名一致，否则 FastAPI 启动就会报错
- 类型注解自动完成转换：`/todos/1` → `1`（int）；`/todos/abc` → 422
- 不加类型注解时默认是 `str`

### 4.2 校验

```python
from typing import Annotated
from fastapi import Path

@app.get("/todos/{todo_id}")
def get_todo(todo_id: Annotated[int, Path(ge=1, le=10_000, description="任务 id")]):
    ...
```

`Annotated[类型, Path(...)]` 是 FastAPI 0.95+ 的推荐写法，等价于老写法 `todo_id: int = Path(ge=1)`。

| 校验 | 含义 |
|---|---|
| `ge` / `gt` | 大于等于 / 大于 |
| `le` / `lt` | 小于等于 / 小于 |
| `min_length` / `max_length` | 字符串长度（需要 str 类型） |
| `pattern` | 正则 |
| `title` / `description` | 文档展示 |

校验失败返回 **422**，不是 400。

### 4.3 枚举路径参数

```python
from enum import Enum

class Status(str, Enum):
    todo = "todo"
    doing = "doing"
    done = "done"

@app.get("/todos/status/{status}")
def list_by_status(status: Status):
    return {"status": status.value}
```

好处：非法值自动 422，`/docs` 里直接变成下拉框。

### 4.4 路径里带斜杠

默认 `{param}` 不匹配 `/`。要匹配整段路径（比如文件路径），用 `:path`：

```python
@app.get("/files/{file_path:path}")
def read_file(file_path: str):
    return {"path": file_path}

# GET /files/a/b/c.txt  →  file_path = "a/b/c.txt"
```

---

## 5. 查询参数

### 5.1 判定规则

**没有出现在路径里、且是简单类型**的参数，自动成为查询参数：

```python
@app.get("/todos")
def list_todos(skip: int = 0, limit: int = 10, done: bool | None = None):
    ...
```

请求：`GET /todos?skip=0&limit=10&done=false`

| 写法 | 含义 |
|---|---|
| `limit: int = 10` | 可选，默认 10 |
| `limit: int` | 必填，不传 422 |
| `done: bool \| None = None` | 可选，不传是 None |
| `done: bool = False` | 可选，不传是 False |

布尔值传参规则：`?done=true`、`?done=1`、`?done=on`、`?done=yes` 都算 True（大小写不敏感）。

### 5.2 校验与别名

```python
from typing import Annotated
from fastapi import Query

@app.get("/todos")
def list_todos(
    limit: Annotated[int, Query(ge=1, le=100, description="每页条数")] = 10,
    keyword: Annotated[str | None, Query(alias="q", max_length=50)] = None,
):
    ...
```

`alias="q"` 让外部传 `?q=xxx`，而函数内部仍叫 `keyword`——**对外契约和内部命名解耦**。

### 5.3 列表查询参数

```python
@app.get("/todos")
def list_todos(tag: Annotated[list[str], Query()] = []):
    ...
```

请求：`?tag=work&tag=life` → `["work", "life"]`。注意不是 `?tag=work,life`。

---

## 6. FastAPI 如何判断参数从哪来

这是写路由最容易懵的地方，记住这张表：

| 参数特征 | 来源 |
|---|---|
| 名字出现在路径 `{xxx}` 里 | 路径参数 |
| 简单类型（int/str/bool/float/枚举…） | 查询参数 |
| Pydantic `BaseModel` 子类 | 请求体 JSON |
| `list[...]` 简类型 | 查询参数（多个同名 key） |
| `Depends(...)` | 依赖注入 |
| `Request` / `Response` | 框架对象 |
| `BackgroundTasks` | 后台任务对象 |
| `UploadFile` / `File(...)` | 文件上传（multipart） |
| `Header(...)` / `Cookie(...)` / `Form(...)` | 显式指定来源 |

```python
@app.post("/todos/{todo_id}/comments")
def add_comment(
    todo_id: int,                  # 路径
    body: CommentCreate,           # 请求体
    notify: bool = True,           # 查询参数
    db=Depends(get_db),            # 依赖
):
    ...
```

> 记忆：**路径里有的看路径，模型看 body，其余的简单类型看 query。**

---

## 7. APIRouter 详解

### 7.1 创建与参数

```python
from fastapi import APIRouter, Depends

router = APIRouter(
    prefix="/todos",              # 统一前缀，自动拼到每个路径前
    tags=["todos"],               # 文档分组
    dependencies=[Depends(verify_token)],   # 本组所有接口都要过这个依赖
    responses={404: {"description": "资源不存在"}},  # 本组通用响应文档
)
```

| 参数 | 作用 | 常见坑 |
|---|---|---|
| `prefix` | 路径前缀 | 不要以 `/` 结尾；子路径不要以 `/` 开头，否则拼出双斜杠 |
| `tags` | OpenAPI 分组 | 只影响文档，不影响匹配 |
| `dependencies` | 组级依赖 | 只执行不传值，需要值仍要在函数参数里 `Depends` |
| `responses` | 通用响应文档 | 只是文档，不会真的产生响应 |
| `deprecated` | 整组废弃 | — |
| `default_response_class` | 默认响应类 | 一般不用 |

### 7.2 两个 prefix 的拼接规则

```python
router = APIRouter(prefix="/todos")

@router.get("")          # → /todos
@router.get("/")         # → /todos/
@router.get("/{id}")     # → /todos/{id}
```

- `""` 和 `"/"` **不一样**：前者是 `/todos`，后者是 `/todos/`
- FastAPI 默认开启 `redirect_slashes`，访问 `/todos` 会被 307 重定向到 `/todos/`（反之亦然）
- 前端如果对 307 处理不好（比如跨域），就会出问题，所以**统一用 `""` 或统一用 `"/"`，不要混**

`include_router` 还能再叠加一层前缀：

```python
app.include_router(todos.router, prefix="/api/v1")
# 最终：/api/v1/todos
```

两层前缀是拼接关系，不是覆盖关系。

### 7.3 组级依赖 vs 函数级依赖

```python
# 组级：只需要"执行校验"，不关心返回值
router = APIRouter(prefix="/admin", dependencies=[Depends(require_admin)])

# 函数级：需要用到依赖的返回值
@router.get("/stats")
def stats(user: dict = Depends(get_current_user)):
    return {"user": user["name"]}
```

| 方式 | 能拿到返回值 | 适用 |
|---|---|---|
| `APIRouter(dependencies=[...])` | 否 | 统一鉴权、统一限流 |
| 函数参数 `Depends()` | 是 | 需要当前用户、数据库会话 |

两者可以同时使用，组级先执行。

---

## 8. 真实项目逐行拆解

打开 <a href="../../../../learning/python-todo-api/app/api/routes/todos.py" download>2-todo-api/app/api/routes/todos.py</a>：

```python
from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, status

from app.api.deps import get_todo_service
from app.schemas.todo import TodoCreate, TodoOut, TodoUpdate
from app.services.todo_service import TodoService

router = APIRouter(prefix="/todos", tags=["todos"])
```

逐行看：

| 代码 | 含义 |
|---|---|
| `APIRouter(...)` | 创建路由组，此时**还没注册到应用** |
| `prefix="/todos"` | 本组所有路径都以 `/todos` 开头 |
| `tags=["todos"]` | `/docs` 里归到 todos 分类下 |
| `Depends` | 引入依赖注入（服务层、仓库层由它提供） |
| `Path` / `Query` | 路径/查询参数的校验器 |
| `status` | 状态码常量，避免写魔法数字 |

第一个接口：

```python
@router.get("", response_model=list[TodoOut], summary="任务列表")
def list_todos(
    skip: Annotated[int, Query(ge=0, description="跳过条数")] = 0,
    limit: Annotated[int, Query(ge=1, le=100, description="返回条数")] = 10,
    done: Annotated[bool | None, Query(description="按完成状态过滤")] = None,
    service: TodoService = Depends(get_todo_service),
):
    return service.list_todos(skip, limit, done)
```

| 部分 | 为什么这么写 |
|---|---|
| `@router.get("")` | 拼出 `/todos`，不带尾斜杠 |
| `response_model=list[TodoOut]` | 出口数据必须符合模型，多出的内部字段会被过滤 |
| `skip/limit/done` | 不在路径里、是简单类型 → 自动成为查询参数 |
| `Query(ge=0)` | 负分页直接 422，不写进业务代码 |
| `service=Depends(...)` | 路由不自己 new 服务，交给依赖系统，测试时能替换 |
| `return service.list_todos(...)` | 路由只做三件事：取参、调服务、返回 |

再往下：

```python
@router.get("/{todo_id}", response_model=TodoOut, summary="任务详情")
def get_todo(
    todo_id: Annotated[int, Path(ge=1, description="任务 id")],
    service: TodoService = Depends(get_todo_service),
):
    return service.get_todo(todo_id)
```

```python
@router.post("", response_model=TodoOut, status_code=status.HTTP_201_CREATED, summary="创建任务")
def create_todo(payload: TodoCreate, service: TodoService = Depends(get_todo_service)):
    return service.create_todo(payload)
```

```python
@router.patch("/{todo_id}", response_model=TodoOut, summary="部分更新任务")
def update_todo(
    todo_id: Annotated[int, Path(ge=1)],
    payload: TodoUpdate,
    service: TodoService = Depends(get_todo_service),
):
    return service.update_todo(todo_id, payload)
```

```python
@router.delete("/{todo_id}", status_code=status.HTTP_204_NO_CONTENT, summary="删除任务")
def delete_todo(
    todo_id: Annotated[int, Path(ge=1)],
    service: TodoService = Depends(get_todo_service),
):
    service.delete_todo(todo_id)
```

两个细节：

- `204` 表示「成功但没有响应体」，所以函数不 return。如果返回了内容，Starlette 会报错。
- `payload: TodoUpdate` 是 Pydantic 模型 → 自动从 JSON 请求体取，不需要 `Body(...)`。

---

## 9. 路由注册：从模块到应用

`todos.py` 只是定义，**必须注册才会生效**。在 `app/main.py` 里：

```python
from app.api.routes import todos

app.include_router(todos.router)
```

`include_router` 做的事：把 `todos.router` 注册进应用的路由表，并拼接前缀。注册之后这些接口才会被匹配，也才会出现在 `/docs` 里。

### 9.1 多个模块的汇总写法

接口一多，`main.py` 里会有十几行 `include_router`。可以建一个汇总文件：

```python
# app/api/routes/__init__.py
from .todos import router as todos_router
from .users import router as users_router

all_routers = [todos_router, users_router]

__all__ = ["all_routers"]
```

```python
# app/main.py
from app.api.routes import all_routers

for r in all_routers:
    app.include_router(r)
```

### 9.2 目录结构建议

```
app/
├── api/
│   ├── deps.py                 # 依赖：get_db、get_current_user、get_service
│   └── routes/
│       ├── __init__.py         # 汇总导出
│       ├── todos.py            # /todos
│       ├── users.py            # /users
│       └── auth.py             # /auth
└── main.py                     # 只负责组装
```

原则：**一个业务领域一个文件**，文件里只放路由，业务逻辑放 service。

### 9.3 注册顺序

路由按注册先后匹配，**先注册先匹配**。这会导致经典 bug：

```python
@router.get("/{todo_id}")      # 先注册
def get_todo(todo_id: int): ...

@router.get("/search")         # 后注册，永远匹配不到
def search(): ...
```

`GET /todos/search` 会先命中 `/{todo_id}`，然后因为 `"search"` 转不成 int 返回 422。

**正确做法：静态路径写在动态路径前面。**

```python
@router.get("/search")
def search(): ...

@router.get("/{todo_id}")
def get_todo(todo_id: int): ...
```

---

## 10. 路由分组策略

| 策略 | 结构 | 适合 |
|---|---|---|
| 按业务 | `/todos`、`/users`、`/orders` | 绝大多数项目 |
| 按版本 | `/api/v1/...`、`/api/v2/...` | 对外 API、需要并行维护旧版 |
| 按权限 | `/admin/...`、`/me/...` | 后台与用户端分离 |
| 按公开性 | `/public/...`、`/internal/...` | 网关/内网隔离 |

组合示例：

```python
# main.py
app.include_router(todos.router, prefix="/api/v1")
app.include_router(admin_router, prefix="/api/v1/admin", dependencies=[Depends(require_admin)])
```

版本化的关键是：**v1 的代码不动，v2 新建一套 router**，而不是在函数里写 if 判断版本。

---

## 11. 路由与 /docs 的关系

FastAPI 根据路由表自动生成 OpenAPI 文档：

| 代码 | 在 /docs 里的效果 |
|---|---|
| `tags` | 分组折叠面板 |
| `summary` | 接口标题 |
| `description` | 展开后的说明（支持 Markdown） |
| 参数类型 + `Query/Path` 校验 | 参数表格和取值范围 |
| Pydantic 模型 | 请求体示例、字段说明 |
| `response_model` | 响应示例 |
| `status_code` | 文档里标注的成功状态码 |
| `responses={404: ...}` | 补充其他状态码说明 |

写好路由参数，文档就不用另写——这是 FastAPI 最大的收益之一。

### operationId 冲突

FastAPI 用「函数名 + 路径」生成 operationId。两个不同模块里有同名函数，可能触发警告：

```
Duplicate Operation ID Duplicate Operation ID create_todo_todos_post ...
```

解决：给其中一个加 `operation_id="createTodoV2"`，或给函数起唯一的名字。

---

## 12. 常见坑清单

| 现象 | 原因 | 解决 |
|---|---|---|
| 访问 `/todos` 返回 307 | 路由定义成了 `/todos/` | 统一用 `""` 或统一用 `"/"` |
| `/todos/search` 返回 422 | 被 `/{todo_id}` 先匹配 | 静态路径放前面 |
| `/api/v1//todos` 双斜杠 | prefix 结尾带 `/`，子路径开头带 `/` | 只在 prefix 写开头斜杠 |
| 405 Method Not Allowed | 路径对了但方法不对 | 检查装饰器方法 |
| 404 但代码明明写了 | router 没 include | 用 `app.openapi()["paths"]` 确认 |
| 启动报错 `Path params must be...` | 路径里的 `{name}` 和函数参数名不一致 | 名字必须完全一致 |
| 返回 422 而不是 400 | FastAPI 校验失败默认 422 | 想统一就自定义异常处理器 |
| 函数改了但接口没变 | uvicorn 没开 `--reload` | 开发时加 `--reload` |
| 路由里越来越长 | 业务逻辑写进了路由 | 下沉到 service |

---

## 13. 自测清单

1. `APIRouter(prefix="/todos")` 搭配 `@router.get("")` 和 `@router.get("/")`，最终路径分别是什么？访问另一个会不会被重定向？
2. 写出一个带 `ge=1`、`le=100` 校验的查询参数，并说明非法值返回什么状态码。
3. 路径 `/todos/{todo_id}` 和 `/todos/search` 谁应该写在前面？为什么？
4. `app.include_router(r, prefix="/api/v1")` 后，原本的 `/todos` 变成什么？两层 prefix 是覆盖还是拼接？
5. 组级 `dependencies=[Depends(f)]` 和函数参数 `Depends(f)` 的区别是什么？
6. 一个函数参数是 Pydantic 模型、一个是 `int`、一个是路径里的 `{id}`，分别从请求的哪里取值？
7. 为什么 `204` 的接口不能 `return` 内容？
8. 写出把 `todos.py`、`users.py` 两个路由模块汇总注册到 `main.py` 的代码。

## 14. 动手练习

给 `2-todo-api` 做三件事：

1. 新建 `app/api/routes/system.py`，把 `main.py` 里的 `/health` 移过去，用 `APIRouter(prefix="/system", tags=["system"])`。
2. 给所有路由加上 `/api/v1` 版本前缀。
3. 增加 `GET /todos/search?q=关键字`，验证它必须写在 `/{todo_id}` 之前，否则会被 422 拦截。

完成后用 `app.openapi()["paths"]` 检查注册结果，确认 `/api/v1/todos/search` 出现在其中，且访问 `/api/v1/todos/search?q=学习` 返回 200 而不是 422。

> 相关文档：[04-Web开发.md](04-01-HTTP与REST.md) 讲 HTTP 与 FastAPI 全流程，本篇专讲路由机制。


## 学习导航

- 上一知识点：[代码质量与工程规范](08-02-代码质量与工程规范.md)
- 下一知识点：[图形界面 Tkinter](10-图形界面Tkinter.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
