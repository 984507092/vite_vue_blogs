"""Login acceptance uses the same real TCP server fixture as the orders suite."""
from concurrent.futures import ThreadPoolExecutor
import base64
import json
import os
from pathlib import Path
import subprocess
import sys
import threading

import httpx
import pytest

from test_http import lab


def initialize_login(lab, tmp_path):
    env = os.environ.copy()
    env.update(SAAS_ORDERS_DB=str(lab["store"].filename),
               SAAS_ORDERS_KEY_FILE=str(tmp_path / "signing.key"),
               SAAS_ORDERS_LOGIN_FILE=str(tmp_path / "demo-login.json"))
    result = subprocess.run([sys.executable, "-m", "app.cli", "init"], env=env,
                            capture_output=True, text=True, check=True)
    document = json.loads(Path(env["SAAS_ORDERS_LOGIN_FILE"]).read_text(encoding="utf-8"))
    assert document["password"] not in result.stdout + result.stderr
    return env, document


def test_login_unknown_and_wrong_password_share_one_failure(lab, tmp_path):
    initialize_login(lab, tmp_path)
    responses = [lab["client"].post("/api/v1/auth/login", json={"username": user, "password": "wrong"})
                 for user in ["buyer-a", "unknown-user"]]
    assert [r.status_code for r in responses] == [401, 401]
    assert responses[0].json() == responses[1].json() == {
        "error": {"code": "INVALID_CREDENTIALS", "message": "Invalid username or password"}}
    assert all(r.headers["www-authenticate"] == "Bearer" for r in responses)


@pytest.mark.parametrize("body", [
    {}, {"username": "buyer-a"}, {"username": 10, "password": "valid-length"},
    {"username": " buyer-a", "password": "valid-length"},
    {"username": "buyer-a", "password": ""},
    {"username": "buyer-a", "password": "x" * 129},
    {"username": "buyer-a", "password": "valid-length", "role": "admin"},
])
def test_login_runtime_schema_is_public_but_strict(lab, body):
    response = lab["client"].post("/api/v1/auth/login", json=body)
    assert response.status_code == 422
    assert "password" not in response.text


def test_login_requires_json_and_obeys_existing_body_limit(lab):
    response = lab["client"].post("/api/v1/auth/login", content='{"username":"buyer-a","password":"wrong-password"}',
                                 headers={"Content-Type": "text/plain"})
    assert response.status_code == 422
    assert lab["client"].post("/api/v1/auth/login", content=b"x" * 17000,
                              headers={"Content-Type": "application/json"}).status_code == 413


def test_login_token_600_seconds_accesses_orders_without_cli_token(lab, tmp_path):
    _env, local = initialize_login(lab, tmp_path)
    # No Authorization and no X-Tenant-Id: login must establish identity first.
    response = lab["client"].post("/api/v1/auth/login", json={"username": "buyer-a", "password": local["password"]})
    assert response.status_code == 200
    data = response.json()["data"]
    assert set(data) == {"accessToken", "tokenType", "expiresIn", "user"}
    assert data["tokenType"] == "Bearer" and data["expiresIn"] == 600
    assert data["user"] == {"id": "buyer-a", "username": "buyer-a"}
    for username in ["buyer-b", "warehouse-a"]:
        other = lab["client"].post("/api/v1/auth/login", json={"username": username, "password": local["password"]})
        assert other.status_code == 200 and other.json()["data"]["user"] == {"id": username, "username": username}
    encoded = data["accessToken"].split(".")[1]
    claims = json.loads(base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4)))
    assert claims["exp"] - claims["iat"] == 600
    assert "password" not in claims and "tenant" not in claims
    headers = {"Authorization": "Bearer " + data["accessToken"], "X-Tenant-Id": "tenant-a", "Idempotency-Key": "login-order"}
    created = lab["client"].post("/api/v1/orders", headers=headers, json={"items": [{"skuId": "sku-1", "quantity": 1}]})
    assert created.status_code == 201 and created.json()["data"]["buyerId"] == "buyer-a"
    headers["X-Tenant-Id"] = "tenant-b"
    assert lab["client"].get("/api/v1/orders", headers=headers).status_code == 403
    # New protected routes under /auth must not inherit the login exception.
    @lab["app"].post("/api/v1/auth/private")
    def private_auth():
        return {"secret": "must remain protected"}
    assert lab["client"].post("/api/v1/auth/private", json={}).status_code == 401


def test_init_salts_hashes_and_never_resets_password_membership_or_stock(lab, tmp_path):
    env, local = initialize_login(lab, tmp_path)
    filename = Path(env["SAAS_ORDERS_LOGIN_FILE"])
    saved = filename.read_bytes()
    with lab["store"].connect() as conn:
        credentials = [dict(row) for row in conn.execute("SELECT * FROM login_credentials ORDER BY username")]
        conn.execute("UPDATE products SET stock=1 WHERE tenant_id='tenant-a'")
        conn.execute("DELETE FROM memberships WHERE tenant_id='tenant-a' AND user_id='buyer-a'")
    assert len(credentials) == 3
    assert len({row["password_hash"] for row in credentials}) == 3
    assert all(row["password_hash"].startswith("scrypt$32768$8$3$") for row in credentials)
    assert local["password"].encode() not in lab["store"].filename.read_bytes()
    initialize_login(lab, tmp_path)
    assert filename.read_bytes() == saved
    with lab["store"].connect() as conn:
        assert credentials == [dict(row) for row in conn.execute("SELECT * FROM login_credentials ORDER BY username")]
        assert conn.execute("SELECT stock FROM products WHERE tenant_id='tenant-a'").fetchone()[0] == 1
        assert conn.execute("SELECT count(*) FROM memberships WHERE tenant_id='tenant-a' AND user_id='buyer-a'").fetchone()[0] == 0
    # Identity is still valid, but the old membership was not recreated.
    login = lab["client"].post("/api/v1/auth/login", json={"username": "buyer-a", "password": local["password"]})
    assert login.status_code == 200
    assert lab["client"].get("/api/v1/orders", headers={"Authorization": "Bearer " + login.json()["data"]["accessToken"], "X-Tenant-Id": "tenant-a"}).status_code == 403


def test_login_failure_budget_blocks_after_five_attempts(lab, tmp_path):
    _env, local = initialize_login(lab, tmp_path)
    clock = [100.0]
    lab["app"].state.login_service.budget.clock = lambda: clock[0]
    for index in range(5):
        response = lab["client"].post("/api/v1/auth/login", json={"username": f"missing-{index}", "password": "wrong-password"})
        assert response.status_code == 401
    response = lab["client"].post("/api/v1/auth/login", json={"username": "buyer-a", "password": local["password"]})
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "LOGIN_RATE_LIMIT"
    assert response.headers["retry-after"] == "60"
    assert lab["client"].get("/health").status_code == 200
    clock[0] = 161.0
    assert lab["client"].post("/api/v1/auth/login", json={"username": "buyer-a", "password": local["password"]}).status_code == 200


def test_login_kdf_concurrency_is_bounded_and_does_not_block_health(lab, tmp_path, monkeypatch):
    import app.login as login_module
    _env, local = initialize_login(lab, tmp_path)
    original = login_module.verify_password
    admitted = threading.Event()
    release = threading.Event()
    mutex = threading.Lock()
    active = 0

    def held_verify(password, encoded):
        nonlocal active
        with mutex:
            active += 1
            if active == 2:
                admitted.set()
        assert release.wait(8)
        return original(password, encoded)

    monkeypatch.setattr(login_module, "verify_password", held_verify)
    def request():
        with httpx.Client(base_url=lab["url"], timeout=10, trust_env=False) as client:
            return client.post("/api/v1/auth/login", json={"username": "buyer-a", "password": local["password"]})
    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = pool.submit(request), pool.submit(request)
        try:
            assert admitted.wait(8)
            assert request().status_code == 429
            assert lab["client"].get("/health").status_code == 200
        finally:
            release.set()
        assert first.result().status_code == second.result().status_code == 200


def test_inactive_user_and_wrong_password_share_failure(lab, tmp_path):
    _env, local = initialize_login(lab, tmp_path)
    with lab["store"].connect() as conn:
        conn.execute("UPDATE users SET active=0 WHERE id='buyer-a'")
    inactive = lab["client"].post("/api/v1/auth/login", json={"username": "buyer-a", "password": local["password"]})
    wrong = lab["client"].post("/api/v1/auth/login", json={"username": "buyer-b", "password": "wrong-password"})
    assert inactive.status_code == wrong.status_code == 401
    assert inactive.json() == wrong.json()


def test_missing_local_password_file_never_resets_existing_hashes(lab, tmp_path):
    env, _local = initialize_login(lab, tmp_path)
    with lab["store"].connect() as conn:
        original = [tuple(row) for row in conn.execute("SELECT * FROM login_credentials ORDER BY username")]
    Path(env["SAAS_ORDERS_LOGIN_FILE"]).unlink()
    result = subprocess.run([sys.executable, "-m", "app.cli", "init"], env=env, capture_output=True, text=True)
    assert result.returncode != 0
    assert not Path(env["SAAS_ORDERS_LOGIN_FILE"]).exists()
    with lab["store"].connect() as conn:
        assert original == [tuple(row) for row in conn.execute("SELECT * FROM login_credentials ORDER BY username")]
