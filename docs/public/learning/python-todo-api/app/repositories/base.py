"""仓库接口：定义存储层必须具备的能力。

业务层只依赖这个协议，换数据库时新增一个实现即可。
"""

from typing import Protocol

from app.schemas.todo import TodoCreate, TodoUpdate


class TodoRepository(Protocol):
    def list(self, skip: int, limit: int, done: bool | None = None) -> list[dict]:
        """按分页和完成状态返回列表。"""
        ...

    def get(self, todo_id: int) -> dict | None:
        """按 id 查询，不存在返回 None。"""
        ...

    def create(self, data: TodoCreate) -> dict:
        """创建并返回新记录。"""
        ...

    def update(self, todo_id: int, data: TodoUpdate) -> dict | None:
        """部分更新，记录不存在返回 None。"""
        ...

    def delete(self, todo_id: int) -> bool:
        """删除，返回是否真的删掉了。"""
        ...
