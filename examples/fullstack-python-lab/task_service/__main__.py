import uvicorn

from .app import create_app
from .settings import load_settings


def main():
    try:
        settings = load_settings()
    except ValueError as error:
        raise SystemExit(f"Configuration error: {error}") from error
    uvicorn.run(
        create_app(settings.database_path, settings.tokens),
        host="127.0.0.1",
        port=settings.port,
        timeout_graceful_shutdown=10,
    )


if __name__ == "__main__":
    main()
