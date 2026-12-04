from fastapi.testclient import TestClient
from app import create_app

with TestClient(create_app()) as client:
    assert client.post("/notes", json={"title": 3}).status_code == 422
    assert client.post("/notes", json={"title": "ok", "role": "admin"}).status_code == 422
    response = client.post("/notes", json={"title": " valid "})
    assert response.status_code == 201
    assert response.json() == {"id": 1, "title": "valid"}
    assert client.get("/notes/word").status_code == 422
    assert client.get("/notes?limit=0").status_code == 422
    print("path, query, Pydantic validation and response filtering verified")
