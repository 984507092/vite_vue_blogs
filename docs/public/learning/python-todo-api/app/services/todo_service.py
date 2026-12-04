"""Todo 业务逻辑。"""

from app.core.exceptions import NotFoundError
from app.repositories.base import TodoRepository
from app.schemas.todo import TodoCreate, TodoUpdate


class TodoService:
    def __init__(self, repo: TodoRepository) -> None:
        self.repo = repo

    def list_todos(self, skip: int, limit: int, done: bool | None = None) -> list[dict]:
        return self.repo.list(skip, limit, done)

    def get_todo(self, todo_id: int) -> dict:
        item = self.repo.get(todo_id)
        if item is None:
            raise NotFoundError(f"Todo {todo_id} 不存在")
        return item

    def create_todo(self, data: TodoCreate) -> dict:
        return self.repo.create(data)

    def update_todo(self, todo_id: int, data: TodoUpdate) -> dict:
        item = self.repo.update(todo_id, data)
        if item is None:
            raise NotFoundError(f"Todo {todo_id} 不存在")
        return item

    def delete_todo(self, todo_id: int) -> None:
        if not self.repo.delete(todo_id):
            raise NotFoundError(f"Todo {todo_id} 不存在")
