"""内存版仓库：零依赖，适合学习和测试。

换成 SQLite / MySQL 时，只需要再写一个
实现相同方法的 SQLTodoRepository，然后改 api/deps.py 一行。
"""

from datetime import datetime, timezone

from app.schemas.todo import TodoCreate, TodoUpdate


class InMemoryTodoRepository:
    def __init__(self) -> None:
        self._items: dict[int, dict] = {}
        self._next_id = 1

    def list(self, skip: int, limit: int, done: bool | None = None) -> list[dict]:
        items = sorted(self._items.values(), key=lambda item: item["id"])
        if done is not None:
            items = [item for item in items if item["done"] is done]
        return items[skip : skip + limit]

    def get(self, todo_id: int) -> dict | None:
        return self._items.get(todo_id)

    def create(self, data: TodoCreate) -> dict:
        item = {
            "id": self._next_id,
            "title": data.title,
            "done": data.done,
            "created_at": datetime.now(timezone.utc),
        }
        self._items[item["id"]] = item
        self._next_id += 1
        return item

    def update(self, todo_id: int, data: TodoUpdate) -> dict | None:
        item = self._items.get(todo_id)
        if item is None:
            return None
        # exclude_unset：只更新客户端真正传了的字段（PATCH 语义）
        # exclude_none：显式传 null 时忽略，避免把 title 置空
        updates = data.model_dump(exclude_unset=True, exclude_none=True)
        item.update(updates)
        return item

    def delete(self, todo_id: int) -> bool:
        return self._items.pop(todo_id, None) is not None
