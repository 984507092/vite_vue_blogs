import sqlite3
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from task_service.app import create_app, current_owner


TOKENS = {"test-alice-token": "alice", "test-bob-token": "bob"}
ALICE = {"Authorization": "Bearer test-alice-token"}
BOB = {"Authorization": "Bearer test-bob-token"}


@pytest.fixture
def database_path(tmp_path):
    return tmp_path / "workspacehub.sqlite3"


@pytest.fixture
def client(database_path):
    with TestClient(create_app(database_path, TOKENS)) as active_client:
        yield active_client


def create(client, key="request-1", payload=None, headers=ALICE):
    return client.post(
        "/api/tasks",
        headers={**headers, "Idempotency-Key": key},
        json=payload if payload is not None else {"title": "Read API docs"},
    )


def test_health_does_not_require_token(client):
    assert client.get("/api/health/live").status_code == 200
    assert client.get("/api/health/ready").status_code == 200


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer wrong"}, {"Authorization": "Basic test-alice-token"}])
def test_tasks_require_known_bearer_token(client, headers):
    response = client.get("/api/tasks", headers=headers)
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


@pytest.mark.parametrize("payload", [
    {"title": "   "}, {"title": "x" * 121}, {"title": 9}, {},
    {"title": "valid", "body": "x" * 10001},
    {"title": "valid", "body": None},
    {"title": "valid", "status": "deleted"},
    {"title": "valid", "owner": "bob"},
])
def test_create_validates_shape_and_business_fields(client, payload):
    assert create(client, payload=payload).status_code == 422
    assert client.get("/api/tasks", headers=ALICE).json() == {"tasks": []}


def test_create_normalizes_title_preserves_body_and_sets_owner(client):
    response = create(client, payload={"title": "  Read API docs  ", "body": "  keep this\n"})
    assert response.status_code == 201
    assert response.json()["task"] == {
        "id": response.json()["task"]["id"], "owner": "alice",
        "title": "Read API docs", "body": "  keep this\n", "status": "todo", "version": 1,
    }


def test_idempotency_uses_normalized_input_and_original_response(client):
    first = create(client, payload={"title": "  Read API docs "})
    assert first.status_code == 201
    task = first.json()["task"]
    changed = client.patch(f"/api/tasks/{task['id']}", headers=ALICE, json={"status": "done", "version": 1})
    assert changed.status_code == 200
    replay = create(client, payload={"body": "", "status": "todo", "title": "Read API docs"})
    assert replay.status_code == 200
    assert replay.json() == first.json()
    assert client.get("/api/tasks", headers=ALICE).json()["tasks"][0]["version"] == 2


def test_idempotency_conflict_does_not_create_a_second_task(client):
    assert create(client).status_code == 201
    conflict = create(client, payload={"title": "Different content"})
    assert conflict.status_code == 409
    assert len(client.get("/api/tasks", headers=ALICE).json()["tasks"]) == 1


def test_key_is_scoped_by_owner_and_other_owner_cannot_update(client):
    alice_task = create(client).json()["task"]
    assert client.get("/api/tasks", headers=BOB).json() == {"tasks": []}
    response = client.patch(f"/api/tasks/{alice_task['id']}", headers=BOB, json={"status": "done", "version": 1})
    assert response.status_code == 404
    assert create(client, headers=BOB).status_code == 201
    assert len(client.get("/api/tasks", headers=ALICE).json()["tasks"]) == 1


def test_version_is_required_and_stale_update_cannot_overwrite(client):
    task = create(client).json()["task"]
    url = f"/api/tasks/{task['id']}"
    assert client.patch(url, headers=ALICE, json={"status": "done"}).status_code == 422
    result = client.patch(url, headers=ALICE, json={"status": "done", "version": 1})
    assert result.status_code == 200
    assert result.json()["task"]["version"] == 2
    assert client.patch(url, headers=ALICE, json={"status": "todo", "version": 1}).status_code == 409
    assert client.get("/api/tasks", headers=ALICE).json()["tasks"][0]["status"] == "done"


@pytest.mark.parametrize("payload", [
    {"status": "done", "version": 0}, {"status": "done", "version": True},
    {"status": "done", "version": "1"}, {"status": "done", "version": 1, "title": "extra"},
    {"status": "invalid", "version": 1},
    {"status": "done", "version": 9007199254740992},
    {"status": "done", "version": 2 ** 63},
    {"status": "done", "version": 10 ** 80},
])
def test_patch_rejects_invalid_or_extra_fields(client, payload):
    task = create(client).json()["task"]
    assert client.patch(f"/api/tasks/{task['id']}", headers=ALICE, json=payload).status_code == 422
    assert client.get("/api/tasks", headers=ALICE).json()["tasks"][0]["version"] == 1


@pytest.mark.parametrize("key", [None, "", " ", "x" * 129])
def test_idempotency_key_is_required_and_bounded(client, key):
    headers = {**ALICE}
    if key is not None:
        headers["Idempotency-Key"] = key
    assert client.post("/api/tasks", headers=headers, json={"title": "valid"}).status_code == 422


def test_malformed_json_is_client_error(client):
    response = client.post("/api/tasks", headers={**ALICE, "Idempotency-Key": "json", "Content-Type": "application/json"}, content="{")
    assert response.status_code == 422


def test_data_and_idempotency_survive_application_reconnection(database_path):
    with TestClient(create_app(database_path, TOKENS)) as first:
        response = create(first)
        assert response.status_code == 201
        original = response.json()
    with TestClient(create_app(database_path, TOKENS)) as second:
        assert second.get("/api/tasks", headers=ALICE).json()["tasks"] == [original["task"]]
        replay = create(second)
        assert replay.status_code == 200
        assert replay.json() == original


def test_create_rolls_back_task_when_idempotency_write_fails(client, database_path):
    # A database trigger provides a real failure after the task INSERT, without a production test hook.
    with sqlite3.connect(database_path) as connection:
        connection.execute("CREATE TRIGGER reject_key BEFORE INSERT ON idempotency BEGIN SELECT RAISE(ABORT, 'teaching failure'); END")
    assert create(client).status_code == 503
    assert client.get("/api/tasks", headers=ALICE).json() == {"tasks": []}
    with sqlite3.connect(database_path) as connection:
        assert connection.execute("SELECT COUNT(*) FROM idempotency").fetchone()[0] == 0
        connection.execute("DROP TRIGGER reject_key")
    assert create(client).status_code == 201


def test_ready_reports_database_failure_without_failing_liveness(client, database_path):
    with sqlite3.connect(database_path) as connection:
        connection.execute("DROP TABLE tasks")
    assert client.get("/api/health/live").status_code == 200
    assert client.get("/api/health/ready").status_code == 503


def test_concurrent_same_key_creates_exactly_one_task(client):
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda _: create(client, key="concurrent"), range(2)))
    assert sorted(response.status_code for response in responses) == [200, 201]
    assert responses[0].json() == responses[1].json()
    assert len(client.get("/api/tasks", headers=ALICE).json()["tasks"]) == 1


def test_dependency_override_is_scoped_and_real_storage_remains(client):
    create(client)
    client.app.dependency_overrides[current_owner] = lambda: "bob"
    try:
        assert client.get("/api/tasks").json() == {"tasks": []}
        assert create(client, headers={}).json()["task"]["owner"] == "bob"
    finally:
        client.app.dependency_overrides.clear()
    assert client.get("/api/tasks").status_code == 401


def test_concurrent_updates_with_same_version_have_one_winner(client):
    task = create(client).json()["task"]
    def update(status):
        return client.patch(f"/api/tasks/{task['id']}", headers=ALICE, json={"status": status, "version": 1})
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(update, ["done", "todo"]))
    assert sorted(response.status_code for response in responses) == [200, 409]
    assert client.get("/api/tasks", headers=ALICE).json()["tasks"][0]["version"] == 2
