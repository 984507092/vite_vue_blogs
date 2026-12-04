from fastapi.testclient import TestClient
from app import create_app

with TestClient(create_app()) as client:
    assert client.get("/health").json() == {"framework": "fastapi", "ok": True}
    schema = client.get("/openapi.json").json()
    assert "/notes" in schema["paths"]
    print("FastAPI ASGI application and generated OpenAPI verified")
