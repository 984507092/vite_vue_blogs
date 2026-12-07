from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints


TaskStatus = Literal["todo", "done"]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class CreateTask(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")

    title: Title
    body: str = Field(default="", max_length=10000)
    status: TaskStatus = "todo"


class PatchTask(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")

    status: TaskStatus
    version: int = Field(gt=0, le=9007199254740991)


class Task(BaseModel):
    id: str
    owner: str
    title: str
    body: str
    status: TaskStatus
    version: int


class TaskResponse(BaseModel):
    task: Task


class TaskListResponse(BaseModel):
    tasks: list[Task]
