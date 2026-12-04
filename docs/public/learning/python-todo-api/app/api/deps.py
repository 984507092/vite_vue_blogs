"""依赖注入：决定「用哪个仓库、哪个服务」。

测试时通过 app.dependency_overrides 把 get_repository
替换成干净实例，保证用例之间互不影响。
"""

from functools import lru_cache

from fastapi import Depends

from app.repositories.memory import InMemoryTodoRepository
from app.services.todo_service import TodoService


@lru_cache
def get_repository() -> InMemoryTodoRepository:
    """整个进程共用一个内存仓库。"""
    return InMemoryTodoRepository()


def get_todo_service(
    repo: InMemoryTodoRepository = Depends(get_repository),
) -> TodoService:
    return TodoService(repo)
