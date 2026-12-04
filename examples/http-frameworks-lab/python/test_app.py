import asyncio

from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient

from app import create_app


def test_fastapi_is_a_real_asgi_app_with_openapi():
    with TestClient(create_app()) as client:
        assert client.get("/health").json() == {"framework": "fastapi", "ok": True}
        assert "/notes" in client.get("/openapi.json").json()["paths"]


def test_request_validation_and_response_model():
    with TestClient(create_app()) as client:
        assert client.post("/notes", json={"title": 4}).status_code == 422
        assert client.post("/notes", json={"title": "good", "owner": "forged"}).status_code == 422
        response = client.post("/notes", json={"title": " valid "})
        assert response.status_code == 201
        assert response.json() == {"id": 1, "title": "valid"}
        assert client.get("/notes/1").json() == {"id": 1, "title": "valid"}
        assert client.get("/notes/nope").status_code == 422
        assert client.get("/notes/99").status_code == 404
        assert client.get("/notes?limit=0").status_code == 422


def test_sync_handler_offloads_but_direct_helper_does_not():
    with TestClient(create_app()) as client:
        synchronous = client.get("/execution/sync").json()
        asynchronous = client.get("/execution/async").json()
        direct = client.get("/execution/direct").json()
        assert synchronous["in_loop_thread"] is False
        assert asynchronous["in_loop_thread"] is True
        assert direct["in_loop_thread"] is True


def test_cooperative_async_requests_overlap_by_entry_barrier_not_elapsed_time():
    async def scenario():
        app = create_app()
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            results = await asyncio.wait_for(
                asyncio.gather(client.get("/execution/pair"), client.get("/execution/pair")),
                timeout=3,
            )
            assert [response.status_code for response in results] == [200, 200]
            assert all(response.json()["entered"] == 2 for response in results)

    asyncio.run(scenario())
