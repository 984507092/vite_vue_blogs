"""接口测试：覆盖 CRUD、过滤分页和异常分支。"""


def test_health(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_create_todo(client):
    resp = client.post("/todos", json={"title": "学习 FastAPI"})
    assert resp.status_code == 201
    data = resp.json()
    assert data["title"] == "学习 FastAPI"
    assert data["done"] is False
    assert data["id"] == 1


def test_create_todo_validation_error(client):
    resp = client.post("/todos", json={"title": ""})
    assert resp.status_code == 422


def test_get_todo(client):
    created = client.post("/todos", json={"title": "读书"}).json()
    resp = client.get(f"/todos/{created['id']}")
    assert resp.status_code == 200
    assert resp.json()["title"] == "读书"


def test_get_todo_not_found(client):
    resp = client.get("/todos/999")
    assert resp.status_code == 404
    assert resp.json()["detail"] == "Todo 999 不存在"


def test_update_todo_partial(client):
    created = client.post("/todos", json={"title": "跑步"}).json()
    resp = client.patch(f"/todos/{created['id']}", json={"done": True})
    assert resp.status_code == 200
    data = resp.json()
    assert data["done"] is True
    assert data["title"] == "跑步"


def test_delete_todo(client):
    created = client.post("/todos", json={"title": "临时任务"}).json()
    resp = client.delete(f"/todos/{created['id']}")
    assert resp.status_code == 204
    assert client.get(f"/todos/{created['id']}").status_code == 404


def test_filter_and_pagination(client):
    for i in range(5):
        client.post("/todos", json={"title": f"任务{i}"})
    client.patch("/todos/1", json={"done": True})
    client.patch("/todos/3", json={"done": True})

    done_items = client.get("/todos", params={"done": "true"}).json()
    assert len(done_items) == 2

    page = client.get("/todos", params={"skip": 0, "limit": 2}).json()
    assert len(page) == 2
    assert page[0]["id"] == 1
