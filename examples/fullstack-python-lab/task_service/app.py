import sqlite3
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from starlette.concurrency import run_in_threadpool

from .repository import ConflictError, NotFoundError, TaskRepository
from .schemas import CreateTask, PatchTask, TaskListResponse, TaskResponse


bearer = HTTPBearer(auto_error=False)


def current_owner(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> str:
    owner = request.app.state.tokens.get(credentials.credentials) if credentials else None
    if owner is None:
        raise HTTPException(status_code=401, detail="Known teaching Bearer token required", headers={"WWW-Authenticate": "Bearer"})
    return owner


Owner = Annotated[str, Depends(current_owner)]


def create_app(database_path: Path, tokens: dict[str, str]) -> FastAPI:
    """Create an isolated app; tests always supply a fresh temporary database."""
    repository = TaskRepository(database_path)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        # Startup also uses the worker pool: sqlite3 is a blocking API.
        await run_in_threadpool(repository.initialize)
        yield
        # Each operation has already closed its connection; no shared pool to close.

    app = FastAPI(title="WorkspaceHub Python Lab", lifespan=lifespan)
    app.state.tokens = dict(tokens)

    @app.exception_handler(ConflictError)
    async def conflict_handler(request: Request, error: ConflictError):
        return JSONResponse(status_code=409, content={"detail": str(error)})

    @app.exception_handler(NotFoundError)
    async def not_found_handler(request: Request, error: NotFoundError):
        return JSONResponse(status_code=404, content={"detail": str(error)})

    @app.exception_handler(sqlite3.Error)
    async def storage_handler(request: Request, error: sqlite3.Error):
        # No SQL text, database path, token or request body goes into the response.
        return JSONResponse(status_code=503, content={"detail": "Teaching storage temporarily unavailable"})

    @app.get("/api/health/live")
    def live():
        return {"status": "live"}

    @app.get("/api/health/ready")
    def ready():
        repository.ready()
        return {"status": "ready"}

    @app.get("/api/tasks", response_model=TaskListResponse)
    def list_tasks(owner: Owner):
        return {"tasks": repository.list_for(owner)}

    @app.post("/api/tasks", response_model=TaskResponse, status_code=201)
    def create_task(
        payload: CreateTask,
        response: Response,
        owner: Owner,
        request_key: Annotated[str, Header(alias="Idempotency-Key", min_length=1, max_length=128, pattern=r"^[A-Za-z0-9._:-]+$")],
    ):
        task, created = repository.create(owner, request_key, payload)
        response.status_code = 201 if created else 200
        return {"task": task}

    @app.patch("/api/tasks/{task_id}", response_model=TaskResponse)
    def patch_task(task_id: str, payload: PatchTask, owner: Owner):
        return {"task": repository.patch(owner, task_id, payload)}

    return app
