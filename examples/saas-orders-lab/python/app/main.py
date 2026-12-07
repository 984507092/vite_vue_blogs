from __future__ import annotations

import asyncio
from pathlib import Path
import os
import re
import sqlite3

from fastapi import APIRouter, Depends, FastAPI, Header, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .errors import DomainError
from .login import LoginService
from .schemas import Command, CreateOrder, LoginInput
from .security import verify_token
from .service import Actor, OrderService
from .storage import Store

bearer = HTTPBearer(auto_error=False)
PUBLIC = {("GET", "/health"), ("POST", "/api/v1/auth/login")}


class BodyLimitMiddleware:
    """Bound retained body bytes before Pydantic/JSON; no global memory/time guarantee."""
    def __init__(self, app, maximum=16_384):
        self.app, self.maximum = app, maximum

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in {"POST", "PUT", "PATCH"}:
            return await self.app(scope, receive, send)
        chunks, size = [], 0
        try:
            async with asyncio.timeout(5):
                while True:
                    message = await receive()
                    if message["type"] == "http.disconnect":
                        return
                    chunk = message.get("body", b"")
                    size += len(chunk)
                    if size > self.maximum:
                        await JSONResponse({"error": {"code": "BODY_TOO_LARGE", "message": "Body exceeds 16 KiB"}}, status_code=413)(scope, receive, send)
                        return
                    chunks.append(chunk)
                    if not message.get("more_body", False):
                        break
        except TimeoutError:
            await JSONResponse({"error": {"code": "BODY_TIMEOUT", "message": "Body read deadline exceeded"}}, status_code=408)(scope, receive, send)
            return
        delivered = False

        async def replay():
            nonlocal delivered
            if not delivered:
                delivered = True
                return {"type": "http.request", "body": b"".join(chunks), "more_body": False}
            return await receive()

        await self.app(scope, replay, send)


def authenticate(request: Request, credentials: HTTPAuthorizationCredentials | None = Depends(bearer)) -> str | None:
    if (request.method, request.url.path) in PUBLIC:
        return None
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise DomainError(401, "UNAUTHORIZED", "A valid unexpired Bearer token is required")
    subject = verify_token(credentials.credentials, request.app.state.secret)
    request.state.subject = subject
    return subject


def actor(request: Request, subject: str | None = Depends(authenticate),
          tenant_id: str = Header(alias="X-Tenant-Id", min_length=1, max_length=64)) -> Actor:
    if subject is None or not re.fullmatch(r"tenant-[a-z0-9-]+", tenant_id):
        raise DomainError(422, "TENANT_SELECTOR", "A valid X-Tenant-Id selector is required")
    return Actor(subject, tenant_id)


def permission(name: str):
    def dependency(request: Request, selected: Actor = Depends(actor)) -> Actor:
        request.app.state.service.authorize(selected, name)
        return selected
    return dependency


def create_app(*, store: Store, secret: bytes) -> FastAPI:
    if len(secret) < 32:
        raise ValueError("Fixture signing secret must contain at least 32 bytes")
    # Only exact method/path entries in PUBLIC bypass Bearer verification.
    app = FastAPI(title="SaaS Orders Python Lab", docs_url=None, redoc_url=None,
                  openapi_url=None, dependencies=[Depends(authenticate)])
    app.state.secret = secret
    app.state.service = OrderService(store)
    app.state.login_service = LoginService(store, secret)
    app.add_middleware(BodyLimitMiddleware)

    @app.exception_handler(DomainError)
    async def domain_error(_request, error):
        headers = {"WWW-Authenticate": "Bearer"} if error.status == 401 else ({"Retry-After": "60"} if error.status == 429 else None)
        return JSONResponse({"error": {"code": error.code, "message": error.message}}, status_code=error.status, headers=headers)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_request, _error):
        # Do not echo potentially private request bodies into errors/logs.
        return JSONResponse({"error": {"code": "VALIDATION", "message": "Request fields or headers are invalid"}}, status_code=422)

    @app.exception_handler(sqlite3.OperationalError)
    async def unavailable(_request, _error):
        return JSONResponse({"error": {"code": "STORAGE_UNAVAILABLE", "message": "Storage could not complete this operation"}}, status_code=503)

    @app.exception_handler(Exception)
    async def unexpected(_request, _error):
        return JSONResponse({"error": {"code": "INTERNAL", "message": "Unexpected operation failure"}}, status_code=500)

    @app.get("/health")
    def health():
        return {"status": "ok", "service": "saas-orders-python"}

    auth_router = APIRouter(prefix="/api/v1/auth", tags=["auth"])

    @auth_router.post("/login")
    def login(payload: LoginInput, request: Request):
        content_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
        if content_type != "application/json":
            raise DomainError(422, "VALIDATION", "Request fields or headers are invalid")
        return {"data": request.app.state.login_service.login(payload.username, payload.password)}

    app.include_router(auth_router)
    router = APIRouter(prefix="/api/v1/orders", tags=["orders"])

    @router.post("")
    def create_order(payload: CreateOrder, request: Request,
                     selected: Actor = Depends(permission("orders:create")),
                     key: str = Header(alias="Idempotency-Key", min_length=1, max_length=128)):
        result, created = app.state.service.create(selected, [x.model_dump() for x in payload.items], key)
        return JSONResponse({"data": result}, status_code=201 if created else 200)

    @router.get("")
    def list_orders(selected: Actor = Depends(permission("orders:read"))):
        return {"data": app.state.service.list(selected)}

    @router.get("/{order_id}")
    def get_order(order_id: str, selected: Actor = Depends(permission("orders:read"))):
        return {"data": app.state.service.get(selected, order_id)}

    @router.post("/{order_id}/cancel")
    def cancel(order_id: str, body: Command, selected: Actor = Depends(permission("orders:cancel"))):
        return {"data": app.state.service.command(selected, order_id, "cancel", body.expectedVersion)}

    @router.post("/{order_id}/ship")
    def ship(order_id: str, body: Command, selected: Actor = Depends(permission("orders:ship"))):
        return {"data": app.state.service.command(selected, order_id, "ship", body.expectedVersion)}

    @router.post("/{order_id}/receive")
    def receive(order_id: str, body: Command, selected: Actor = Depends(permission("orders:receive"))):
        return {"data": app.state.service.command(selected, order_id, "receive", body.expectedVersion)}

    app.include_router(router)
    return app


def locations():
    root = Path(__file__).resolve().parent.parent
    return (Path(os.environ.get("SAAS_ORDERS_DB", root / ".state/orders.sqlite3")).resolve(),
            Path(os.environ.get("SAAS_ORDERS_KEY_FILE", root / ".state/signing.key")).resolve())


def from_environment():
    filename, keyfile = locations()
    if not keyfile.is_file():
        raise RuntimeError("Run uv run python -m app.cli init before starting the fixture API")
    return create_app(store=Store(filename), secret=keyfile.read_bytes())

