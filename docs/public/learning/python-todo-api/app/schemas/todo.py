"""Todo 的请求/响应模型。

TodoCreate  → 创建时的请求体
TodoUpdate  → 部分更新的请求体（字段全部可选）
TodoOut     → 响应体
"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class TodoCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100, description="任务标题")
    done: bool = Field(default=False, description="是否已完成")


class TodoUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=100)
    done: bool | None = None


class TodoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    done: bool
    created_at: datetime
