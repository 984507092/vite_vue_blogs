"""A complete small entry point for lesson 00, run from the python directory."""
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.errors import DomainError
from app.login import LoginService
from app.main import BodyLimitMiddleware, locations
from app.schemas import LoginInput
from app.storage import Store


def create_app() -> FastAPI:
    database_file, signing_file = locations()
    if not signing_file.is_file():
        raise RuntimeError("Run uv run --frozen python -m app.cli init first")
    service = LoginService(Store(database_file), signing_file.read_bytes())
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(BodyLimitMiddleware)

    @app.exception_handler(DomainError)
    async def domain_error(_request, error):
        headers = {"WWW-Authenticate": "Bearer"} if error.status == 401 else ({"Retry-After": "60"} if error.status == 429 else None)
        return JSONResponse({"error": {"code": error.code, "message": error.message}},
                            status_code=error.status, headers=headers)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_request, _error):
        return JSONResponse({"error": {"code": "VALIDATION", "message": "Request fields or headers are invalid"}}, status_code=422)

    @app.post("/api/v1/auth/login")
    def login(body: LoginInput, request: Request):
        content_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
        if content_type != "application/json":
            raise DomainError(422, "VALIDATION", "Request fields or headers are invalid")
        return {"data": service.login(body.username, body.password)}

    return app
