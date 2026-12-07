---
title: "类型标注与Pydantic"
description: "区分静态类型提示与真实输入校验，用 Pydantic 2 固定任务请求模型。"
track: fullstack
stage: "04-后端服务开发"
order: 4
date: 2026-12-07
sources:
  - "https://docs.python.org/3/library/typing.html"
  - "https://docs.pydantic.dev/latest/concepts/models/"
  - "https://docs.pydantic.dev/latest/concepts/strict_mode/"
---

# 类型标注与Pydantic

<MechanismDiagram id="fullstack-validation-normalization" title="输入边界：解析、允许字段与规范化各有顺序" />

**读图：** 从限制体积后的外部输入开始，JSON 解析只确认语法，接着执行字段类型、范围与未知字段策略。按契约补默认值并只规范化允许字段，构造内部 DTO，再由可信身份提供归属。幂等指纹在这些规则稳定后计算，才能让省略默认值与显式默认值重放一致。错误走右侧字段提示而不写数据；合法 DTO 仍不能证明资源权限、唯一性与事务成立，400 或 422 也应按各分支契约明确记录。

<MechanismDiagram id="typescript-compile-runtime-boundary" title="TypeScript 检查与运行时解析的边界" />

**读图：** 左列是项目构建与执行过程，类型检查建立静态约束，生成的 JavaScript 才进入运行环境；类型声明不会自动变成网络输入校验。右列从文件或接口的未知数据出发，经过真实解析器后才构造符合范围与字段规则的业务值。虚线连接数据接收，不表示检查器会在每次请求时重新执行。

## 类型提示不会自动挡住网络输入

前置是函数、容器和异常，环境使用配套项目锁定的 Pydantic 2。`def read(version: int) -> str` 为编辑器与类型检查工具提供信息，Python 执行时并不会因此拒绝字符串参数。HTTP JSON 来自外部，只靠类型标注无法把未知数据变成可信模型；Pydantic 的职责是实际解析、校验并构造结果，两者可以配合使用。

`list[str]` 表达元素类型，`str | None` 表达允许字符串或 None，`Literal['todo', 'done']` 限定候选值。可空与可省略是两回事：字段允许 None 不代表它已有默认值。接口设计应该先确定缺失、null、空字符串各自含义，再决定模型写法，避免客户端与数据库各自补一套默认规则。

## 完整的边界实验

在 `examples/fullstack-python-lab` 同步依赖后保存为 `schema_demo.py`，执行 `uv run --locked python schema_demo.py`。模型与配套任务服务一致：标题去首尾空白，正文保留原始空白，额外字段直接拒绝。

```python
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError

class CreateTask(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    body: str = Field(default="", max_length=10000)
    status: Literal["todo", "done"] = "todo"

class PatchTask(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    status: Literal["todo", "done"]
    version: int = Field(gt=0, le=9007199254740991)

valid = CreateTask.model_validate({"title": "  Read docs  ", "body": "  notes\n"})
print(valid.model_dump())
for data in ({"title": " "}, {"title": 12}, {"title": "ok", "owner": "bob"}):
    try:
        CreateTask.model_validate(data)
    except ValidationError as error:
        print(error.errors()[0]["loc"])
try:
    PatchTask.model_validate({"status": "done", "version": True})
except ValidationError as error:
    print(error.errors()[0]["loc"])
```

第一行得到规范化的 `title: 'Read docs'`、保留空白的 body 和默认 todo；随后依次输出 title、title、owner、version 对应的位置元组。严格模式拒绝数字标题和布尔版本，避免隐式转换隐藏客户端错误。版本同时限定在 JavaScript 安全整数范围，避免跨栈精度差异与 SQLite 整数绑定溢出。校验器给出结构化错误后，API 才能为字段展示提示，不能只依靠一段英文或中文错误句子识别错误类型。

## 校验与转换的取舍

Pydantic 默认允许部分类型转换，这对表单与配置可能方便，但 JSON API 不一定需要。严格模式不是越多越好，而是把允许的转换写入契约：查询参数天生是字符串，版本请求体可以要求整数。`StringConstraints` 放在标题字段上，避免全局 strip 把正文、密码或签名原文一起改掉。

`model_dump()` 得到 Python 字典，`model_dump_json()` 得到 JSON 文本。创建任务的幂等指纹应该基于校验之后、默认值已经补全的字典生成，因此省略 todo 与显式传 todo 可以视为同一语义。正文空白被保留，所以更改正文首尾空白仍是不同内容。规范化规则一旦改变，也可能改变幂等判断，应纳入版本兼容考虑。

## 模型通过还缺什么

合法的 owner 字符串不代表用户可以指定归属，因此创建模型里根本不开放 owner；服务从认证依赖获得它。模型也不能单独保证唯一性、并发版本或事务原子性，这些需要查询条件和数据库约束。响应模型则限制对外字段，防止仓储未来增加内部字段后不经意泄露。

字符串长度上限发生在请求体解析之后，不等于限制网络读取字节。部署仍需要反向代理或服务入口的请求体大小、超时与速率限制；错误日志也不应把完整请求原文保存下来。FastAPI 默认把请求模型错误映射到 422，本路线保留这一契约，跨框架比较时要与 Nest 示例的 400 区分。

## 练习与验收

分别提交缺少正文、正文为 null、未知状态和 121 字标题，记录哪些通过及原因。验收应能解释类型提示与运行时验证的分工，并说清标题规范化、正文保留和额外字段拒绝为何是三个独立决定。修改模型后运行项目测试，检查默认与幂等重放仍一致。

## 官方参考

[typing](https://docs.python.org/3/library/typing.html) 说明标注；[Pydantic 模型](https://docs.pydantic.dev/latest/concepts/models/) 与 [严格模式](https://docs.pydantic.dev/latest/concepts/strict_mode/) 说明执行时行为。

[返回Python路线](./index.md) · [下一篇：异步与ASGI](./05-异步与ASGI.md)
