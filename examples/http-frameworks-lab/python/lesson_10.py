from fastapi.testclient import TestClient
from app import create_app

with TestClient(create_app()) as client:
    synchronous = client.get("/execution/sync").json()
    asynchronous = client.get("/execution/async").json()
    direct = client.get("/execution/direct").json()
    assert synchronous["in_loop_thread"] is False
    assert asynchronous["in_loop_thread"] is True
    assert direct["in_loop_thread"] is True
    print({"sync_def": synchronous, "async_def": asynchronous, "direct_call": direct})
