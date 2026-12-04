"""Todo 相关接口。"""

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, status

from app.api.deps import get_todo_service
from app.schemas.todo import TodoCreate, TodoOut, TodoUpdate
from app.services.todo_service import TodoService

router = APIRouter(prefix="/todos", tags=["todos"])


@router.get("", response_model=list[TodoOut], summary="任务列表")
def list_todos(
    skip: Annotated[int, Query(ge=0, description="跳过条数")] = 0,
    limit: Annotated[int, Query(ge=1, le=100, description="返回条数")] = 10,
    done: Annotated[bool | None, Query(description="按完成状态过滤")] = None,
    service: TodoService = Depends(get_todo_service),
):
    return service.list_todos(skip, limit, done)


@router.get("/{todo_id}", response_model=TodoOut, summary="任务详情")
def get_todo(
    todo_id: Annotated[int, Path(ge=1, description="任务 id")],
    service: TodoService = Depends(get_todo_service),
):
    return service.get_todo(todo_id)


@router.post(
    "",
    response_model=TodoOut,
    status_code=status.HTTP_201_CREATED,
    summary="创建任务",
)
def create_todo(
    payload: TodoCreate,
    service: TodoService = Depends(get_todo_service),
):
    return service.create_todo(payload)


@router.patch("/{todo_id}", response_model=TodoOut, summary="部分更新任务")
def update_todo(
    todo_id: Annotated[int, Path(ge=1)],
    payload: TodoUpdate,
    service: TodoService = Depends(get_todo_service),
):
    return service.update_todo(todo_id, payload)


@router.delete(
    "/{todo_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="删除任务",
)
def delete_todo(
    todo_id: Annotated[int, Path(ge=1)],
    service: TodoService = Depends(get_todo_service),
):
    service.delete_todo(todo_id)
