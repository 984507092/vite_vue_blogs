---
title: FastAPI 路由与请求校验：Path、Query 与模型
description: 通过Pydantic输入模型与response_model核对转换、额外字段、业务缺失和公开响应边界。
track: nest
stage: 09-HTTP框架与模块基础
order: 60
date: 2026-12-04
sources:
  - https://fastapi.tiangolo.com/tutorial/body/
  - https://fastapi.tiangolo.com/tutorial/query-params-str-validations/
  - https://fastapi.tiangolo.com/tutorial/response-model/
---

# FastAPI 路由与请求校验：Path、Query 与模型

## 参数的位置决定解析方式

前置是 FastAPI 应用和 Python 类型标注。目标是让路径、查询、JSON正文和响应分别有明确契约，能够主动发送错误输入并解释由谁拒绝。路径中的 note_id 是资源编号，查询 limit 控制列表范围，正文模型描述创建内容。把它们都标成某个类型不能消除位置差异，更不能自动决定业务权限。

FastAPI 根据路由签名与声明读取输入。Annotated 搭配 Path、Query 可以表达来源和范围；Pydantic BaseModel 描述对象结构。框架会进行指定的转换或验证，所以必须了解实际严格性。实验对正文采用 strict=True，数字 title 不被悄悄转成字符串；路径和查询则按照各自整数规则解析，不假定所有入口都共享完全相同的转换策略。

## 模型中的结构与清洗

app.py 的 NoteInput 只允许 title，禁止额外字段，并对文本长度和空白进行检查。先定义一个允许什么的协议，再实现清洗；不能把所有字段都收进数据库后才希望响应过滤替你保护内部数据。

```python
class NoteInput(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)
    title: str = Field(min_length=1, max_length=80)

    @field_validator('title')
    @classmethod
    def clean_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError('title_empty')
        return cleaned

class NoteOutput(BaseModel):
    id: int
    title: str
```

完整导入都在同包 app.py。长度规则与清洗顺序会影响接受范围，例如原始文本过长即使去空白后变短也可能先被长度拒绝；协议应清楚，而不是随意依赖“用户总会正常输入”。如果要采用不同清洗语义，应调整验证阶段并补输入测试。

## 路由、资源与输出

POST /notes 使用 NoteInput，返回201并经 NoteOutput 形成公开响应。内存记录含 internal 字段，但输出模型只公开 id、title。GET /notes/{note_id} 先做正整数验证，再从仓库找记录；类型合法但记录不存在为404。非法路径文本或不符合声明约束的输入，在本框架默认契约下为422，不要为追求和 Express 外观一致就把错误全部改成200。

```python
@application.get('/notes', response_model=list[NoteOutput])
async def list_notes(limit: Annotated[int, Query(ge=1, le=20)] = 10):
    return notes[:limit]

@application.get('/notes/{note_id}', response_model=NoteOutput)
async def read_note(note_id: Annotated[int, Path(gt=0)]):
    for note in notes:
        if note['id'] == note_id:
            return note
    raise HTTPException(status_code=404, detail='note_not_found')
```

类型与存在性是两项检查，存在性与用户授权又是两项。此内存例子没有账号或跨用户资源控制，不能因编号验证通过就宣称权限完整。response_model 能帮助限制公开形态，但不能代替服务端读数据时的授权，也不能保证所有其他响应路径都正确脱敏。

## 完整可运行校验

下载 [实验包](/learning/http-frameworks-lab.zip)，进入 python，执行 `uv sync --frozen`、`uv run --frozen python lesson_09.py`。脚本全文如下，真实运行模型与路由。

```python
from fastapi.testclient import TestClient
from app import create_app

with TestClient(create_app()) as client:
    assert client.post('/notes', json={'title': 3}).status_code == 422
    assert client.post('/notes', json={'title': 'ok', 'role': 'admin'}).status_code == 422
    response = client.post('/notes', json={'title': ' valid '})
    assert response.status_code == 201
    assert response.json() == {'id': 1, 'title': 'valid'}
    assert client.get('/notes/word').status_code == 422
    assert client.get('/notes?limit=0').status_code == 422
    print('path, query, Pydantic validation and response filtering verified')
```

预期数字与额外角色被拒绝，合法文本去掉首尾空白，输出没有 internal。完整测试还检查不存在编号404和创建后读取。TestClient经过ASGI协议而非TCP；内存记录随应用工厂隔离，重启不保留，不能用这些断言证明数据库事务或部署恢复。

## 调试与练习验收

JSON结构校验不能限制所有传输成本。公开服务还要在服务器或代理层安排正文大小、超时和并发预算；不要等模型收到一个巨大列表后才发现资源已被消耗。本实验的小型模型上限是数据契约，不能代替整个接入层的容量设计。

请求422时看错误位置是 body、path 还是 query，再核对实际发送 Content-Type 与 JSON。客户端抛异常时先区分网络错误和已收到错误响应，不要只截取最后一行。模型字段改名后同时检查OpenAPI、客户端与测试，避免类型声明已改、请求仍按旧结构发送。

练习增加空白 title、数组正文和 limit 超上限三种输入，记录实际状态和错误定位。再设计一个更新模型，明确缺省字段与空值的含义，不需要本轮扩展生产 CRUD。验收能说明转换、清洗、结构、存在性、授权、公开输出分别在哪层发生。参考：[请求正文](https://fastapi.tiangolo.com/tutorial/body/)、[响应模型](https://fastapi.tiangolo.com/tutorial/response-model/)。

[上一课](./08-FastAPI是什么.md) · [下一课](./10-FastAPI同步与异步.md) · [阶段目录](./index.md)
