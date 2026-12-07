"""Real TCP/HTTP acceptance, not TestClient/ASGITransport acceptance."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
import json
import socket
import sqlite3
import threading
import time

import httpx
import pytest
import uvicorn

from app.main import create_app
from app.security import issue_token
from app.service import OrderService
from app.storage import Store


@pytest.fixture
def lab(tmp_path):
    secret = b"isolated-pytest-fixture-secret-32-bytes-minimum"
    store = Store(tmp_path / "orders.sqlite3")
    app = create_app(store=store, secret=secret)
    service = app.state.service
    listener = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    listener.bind(("127.0.0.1", 0))
    listener.listen(128)
    port = listener.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(app, log_level="error", lifespan="on"))
    thread = threading.Thread(target=server.run, kwargs={"sockets": [listener]}, daemon=True)
    thread.start()
    deadline = time.monotonic() + 8
    while not server.started:
        if not thread.is_alive() or time.monotonic() > deadline:
            server.should_exit = True
            thread.join(timeout=3)
            listener.close()
            raise AssertionError("Uvicorn did not become ready")
        time.sleep(0.01)
    url = f"http://127.0.0.1:{port}"
    with httpx.Client(base_url=url, timeout=8, trust_env=False) as client:
        yield {"client": client, "url": url, "store": store, "service": service, "secret": secret, "app": app}
    server.should_exit = True
    thread.join(timeout=8)
    listener.close()
    assert not thread.is_alive(), "HTTP server leaked after test"


def headers(lab, user="buyer-a", tenant="tenant-a", key=None):
    result = {"Authorization": "Bearer " + issue_token(user, lab["secret"]), "X-Tenant-Id": tenant}
    if key is not None:
        result["Idempotency-Key"] = key
    return result


def create(lab, *, user="buyer-a", tenant="tenant-a", key="create-one", quantity=1, extra=None):
    payload = {"items": [{"skuId": "sku-1", "quantity": quantity}]}
    if extra:
        payload.update(extra)
    return lab["client"].post("/api/v1/orders", headers=headers(lab, user, tenant, key), json=payload)


def db_rows(lab, table):
    with lab["store"].connect() as conn:
        return conn.execute(f"SELECT * FROM {table}").fetchall()


def test_public_health_and_global_bearer_reject_missing_expired_forged(lab):
    assert lab["client"].get("/health").json() == {"status": "ok", "service": "saas-orders-python"}
    assert lab["client"].get("/api/v1/orders").status_code == 401
    expired = issue_token("buyer-a", lab["secret"], now=int(time.time()) - 100, ttl=1)
    wrong = issue_token("buyer-a", b"different-private-test-signing-secret")
    for token in [expired, wrong, "not.a.token", issue_token("buyer-a", lab["secret"], audience="wrong")]:
        response = lab["client"].get("/api/v1/orders", headers={"Authorization": "Bearer " + token, "X-Tenant-Id": "tenant-a"})
        assert response.status_code == 401
        assert response.headers["www-authenticate"] == "Bearer"
    token = issue_token("buyer-a", lab["secret"])
    header, payload, signature = token.split(".")
    import base64
    claims = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
    claims["sub"] = "warehouse-a"
    forged = base64.urlsafe_b64encode(json.dumps(claims).encode()).rstrip(b"=").decode()
    assert lab["client"].get("/api/v1/orders", headers={"Authorization": f"Bearer {header}.{forged}.{signature}", "X-Tenant-Id": "tenant-a"}).status_code == 401


@pytest.mark.parametrize("payload", [
    {"items": []}, {"items": [{"skuId": "sku-1", "quantity": 0}]},
    {"items": [{"skuId": "sku-1", "quantity": True}]},
    {"items": [{"skuId": "sku-1", "quantity": "1"}]},
    {"items": [{"skuId": "sku-1", "quantity": 1, "unitPriceMinor": 1}]},
    {"items": [{"skuId": "sku-1", "quantity": 1}], "ownerId": "buyer-b"},
    {"items": [{"skuId": "sku-1", "quantity": 1}], "status": "paid"},
    {"items": [{"skuId": "sku-1", "quantity": 1}] * 2},
])
def test_route_runtime_schema_rejects_untrusted_fields(lab, payload):
    response = lab["client"].post("/api/v1/orders", headers=headers(lab, key="invalid"), json=payload)
    assert response.status_code == 422
    assert not db_rows(lab, "orders")


def test_idempotency_prices_and_request_conflict(lab):
    assert lab["client"].post("/api/v1/orders", headers=headers(lab), json={"items": [{"skuId": "sku-1", "quantity": 1}]}).status_code == 422
    first = create(lab)
    again = create(lab)
    assert first.status_code == 201
    assert again.status_code == 200
    assert first.json() == again.json()
    order = first.json()["data"]
    assert order["totalMinor"] == 1990
    assert order["items"] == [{"skuId": "sku-1", "quantity": 1, "unitPriceMinor": 1990}]
    assert order["version"] == 1 and order["status"] == "pending_payment"
    assert create(lab, quantity=2).status_code == 409
    assert len(db_rows(lab, "orders")) == 1
    assert db_rows(lab, "products")[0]["stock"] == 1
    assert len(db_rows(lab, "outbox")) == len(db_rows(lab, "audit_events")) == 1


def test_membership_rbac_and_resource_scope(lab):
    order = create(lab).json()["data"]
    other = create(lab, user="buyer-b", tenant="tenant-b", key="other-tenant").json()["data"]
    client = lab["client"]
    assert client.get("/api/v1/orders", headers=headers(lab, tenant="tenant-b")).status_code == 403
    assert client.get("/api/v1/orders", headers=headers(lab, "buyer-b")).json() == {"data": []}
    assert client.get(f"/api/v1/orders/{order['id']}", headers=headers(lab, "buyer-b")).status_code == 404
    assert client.get(f"/api/v1/orders/{order['id']}", headers=headers(lab, "buyer-b", "tenant-b")).status_code == 404
    assert client.get(f"/api/v1/orders/{other['id']}", headers=headers(lab, "warehouse-a")).status_code == 404
    assert client.get(f"/api/v1/orders/{order['id']}", headers=headers(lab, "warehouse-a")).status_code == 200
    assert create(lab, user="warehouse-a").status_code == 403
    assert client.post(f"/api/v1/orders/{order['id']}/ship", headers=headers(lab), json={"expectedVersion": 1}).status_code == 403
    with lab["store"].connect() as conn:
        conn.execute("DELETE FROM memberships WHERE user_id='buyer-a' AND tenant_id='tenant-a'")
    assert client.get("/api/v1/orders", headers=headers(lab)).status_code == 403


def test_paid_ship_receive_versions_and_no_http_payment_route(lab):
    order = create(lab).json()["data"]
    url = "/api/v1/orders/" + order["id"]
    assert lab["client"].post(url + "/ship", headers=headers(lab, "warehouse-a"), json={"expectedVersion": 1}).status_code == 409
    assert lab["client"].post(url + "/paid", headers=headers(lab), json={"expectedVersion": 1}).status_code == 404
    paid = lab["service"].record_payment(tenant_id="tenant-a", order_id=order["id"], event_id="payment-one", amount_minor=1990)
    duplicate = lab["service"].record_payment(tenant_id="tenant-a", order_id=order["id"], event_id="payment-one", amount_minor=1990)
    assert paid == duplicate and paid["version"] == 2
    assert lab["client"].post(url + "/cancel", headers=headers(lab), json={"expectedVersion": 2}).status_code == 409
    assert lab["client"].post(url + "/ship", headers=headers(lab, "warehouse-a"), json={"expectedVersion": 1}).status_code == 409
    shipped = lab["client"].post(url + "/ship", headers=headers(lab, "warehouse-a"), json={"expectedVersion": 2})
    assert shipped.json()["data"]["status"] == "shipped"
    assert lab["client"].post(url + "/receive", headers=headers(lab, "buyer-b"), json={"expectedVersion": 3}).status_code == 404
    completed = lab["client"].post(url + "/receive", headers=headers(lab), json={"expectedVersion": 3})
    assert completed.status_code == 200 and completed.json()["data"]["version"] == 4
    assert completed.json()["data"]["status"] == "completed"
    assert len(db_rows(lab, "audit_events")) == len(db_rows(lab, "outbox")) == 4


def test_cancel_releases_once_late_payment_never_reopens(lab):
    order = create(lab).json()["data"]
    url = "/api/v1/orders/" + order["id"] + "/cancel"
    first = lab["client"].post(url, headers=headers(lab), json={"expectedVersion": 1})
    assert first.json()["data"]["status"] == "cancelled"
    assert lab["client"].post(url, headers=headers(lab), json={"expectedVersion": 1}).status_code == 409
    assert db_rows(lab, "products")[0]["stock"] == 2
    late = lab["service"].record_payment(tenant_id="tenant-a", order_id=order["id"], event_id="late-pay", amount_minor=1990)
    assert late["status"] == "cancelled" and late["paymentStatus"] == "refund_pending"
    duplicate = lab["service"].record_payment(tenant_id="tenant-a", order_id=order["id"], event_id="late-pay", amount_minor=1990)
    assert duplicate == late
    assert len(db_rows(lab, "outbox")) == 3
    assert db_rows(lab, "products")[0]["stock"] == 2


def test_rollback_stock_order_key_audit_outbox_together(lab):
    lab["service"].fail_after_stock = True
    response = create(lab, key="rollback")
    assert response.status_code == 500 and response.json()["error"]["code"] == "INTERNAL"
    assert db_rows(lab, "products")[0]["stock"] == 2
    for table in ["orders", "order_items", "idempotency", "outbox", "audit_events"]:
        assert not db_rows(lab, table), table
    lab["service"].fail_after_stock = False
    assert create(lab, key="rollback").status_code == 201


def test_real_http_concurrent_stock_and_duplicate_key(lab):
    def request(i, key):
        with httpx.Client(base_url=lab["url"], timeout=10, trust_env=False) as client:
            return client.post("/api/v1/orders", headers=headers(lab, key=key), json={"items": [{"skuId": "sku-1", "quantity": 1}]})
    with ThreadPoolExecutor(max_workers=6) as pool:
        responses = list(pool.map(lambda i: request(i, f"stock-{i}"), range(6)))
    assert sorted(r.status_code for r in responses) == [201, 201, 409, 409, 409, 409]
    assert db_rows(lab, "products")[0]["stock"] == 0
    assert len(db_rows(lab, "orders")) == 2
    with ThreadPoolExecutor(max_workers=4) as pool:
        # Separate tenant has its own inventory and the same key is shared across these calls.
        def same(_):
            with httpx.Client(base_url=lab["url"], timeout=10, trust_env=False) as client:
                return client.post("/api/v1/orders", headers=headers(lab, "buyer-b", "tenant-b", "concurrent-same"), json={"items": [{"skuId": "sku-1", "quantity": 1}]})
        same_responses = list(pool.map(same, range(4)))
    assert sorted(r.status_code for r in same_responses) == [200, 200, 200, 201]
    assert len({r.json()["data"]["id"] for r in same_responses}) == 1


def test_outbox_failure_rolls_back_and_persistence_survives_store_reopen(lab):
    with lab["store"].connect() as conn:
        conn.execute("CREATE TRIGGER fail_outbox BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT,'controlled outbox failure'); END")
    assert create(lab, key="outbox-failure").status_code == 500
    assert not db_rows(lab, "orders") and not db_rows(lab, "idempotency")
    assert not db_rows(lab, "audit_events")
    assert db_rows(lab, "products")[0]["stock"] == 2
    with lab["store"].connect() as conn:
        conn.execute("DROP TRIGGER fail_outbox")
    order = create(lab, key="outbox-failure").json()["data"]
    reopened = OrderService(Store(lab["store"].filename))
    from app.service import Actor
    assert reopened.get(Actor("buyer-a", "tenant-a"), order["id"]) == order
    assert db_rows(lab, "products")[0]["stock"] == 1
    event = db_rows(lab, "outbox")[0]
    assert event["id"] == json.loads(event["payload_json"])["eventId"]


def test_payment_conflict_and_amount_fail_without_partial_commit(lab):
    order = create(lab).json()["data"]
    from app.errors import DomainError
    with pytest.raises(DomainError) as wrong_amount:
        lab["service"].record_payment(tenant_id="tenant-a", order_id=order["id"], event_id="pay-amount", amount_minor=1)
    assert wrong_amount.value.code == "PAYMENT_AMOUNT"
    assert not db_rows(lab, "payment_events")
    paid = lab["service"].record_payment(tenant_id="tenant-a", order_id=order["id"], event_id="pay-amount", amount_minor=1990)
    with pytest.raises(DomainError) as conflict:
        lab["service"].record_payment(tenant_id="tenant-a", order_id=order["id"], event_id="pay-amount", amount_minor=2)
    assert conflict.value.code == "PAYMENT_EVENT_CONFLICT"
    with pytest.raises(DomainError):
        lab["service"].record_payment(tenant_id="tenant-a", order_id=order["id"], event_id="another-payment", payment_id="real-other-payment", amount_minor=1990)
    assert paid["status"] == "paid"
    assert len(db_rows(lab, "payment_events")) == 1
    assert len(db_rows(lab, "outbox")) == 2


@pytest.mark.parametrize("encoding,target", [(encoding, target) for encoding in ["utf-16", "utf-32"] for target in ["header", "payload"]])
def test_correct_hmac_non_utf8_jwt_is_rejected(lab, encoding, target):
    import base64
    import hashlib
    import hmac
    def encode(value):
        return base64.urlsafe_b64encode(value).rstrip(b"=").decode("ascii")
    now = int(time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    claims = {"sub": "buyer-a", "iss": "saas-orders-local-fixture", "aud": "saas-orders-api", "iat": now, "exp": now + 60}
    encoded_header = encode(json.dumps(header).encode(encoding if target == "header" else "utf-8"))
    encoded_payload = encode(json.dumps(claims).encode(encoding if target == "payload" else "utf-8"))
    signature = encode(hmac.new(lab["secret"], f"{encoded_header}.{encoded_payload}".encode("ascii"), hashlib.sha256).digest())
    token = f"{encoded_header}.{encoded_payload}.{signature}"
    response = lab["client"].get("/api/v1/orders", headers={"Authorization": "Bearer " + token, "X-Tenant-Id": "tenant-a"})
    assert response.status_code == 401


def test_capture_identity_deduplicates_new_events_and_refuses_reassignment(lab):
    from app.errors import DomainError
    first_order = create(lab).json()["data"]
    same_tenant_order = create(lab, user="buyer-b", key="capture-same-tenant").json()["data"]
    other_order = create(lab, user="buyer-b", tenant="tenant-b", key="capture-other").json()["data"]
    first = lab["service"].record_payment(tenant_id="tenant-a", order_id=first_order["id"], event_id="capture-event-1", payment_id="capture-real-1", amount_minor=1990)
    repeated = lab["service"].record_payment(tenant_id="tenant-a", order_id=first_order["id"], event_id="capture-event-2", payment_id="capture-real-1", amount_minor=1990)
    assert first == repeated and repeated["version"] == 2
    assert len(db_rows(lab, "payment_events")) == 2
    assert len(db_rows(lab, "payment_captures")) == 1
    assert len(db_rows(lab, "outbox")) == 4  # Three creates and only one payment transition.
    for tenant, order, amount, event, capture in [
        ("tenant-a", same_tenant_order["id"], 1990, "capture-cross-order", "capture-real-1"),
        ("tenant-b", other_order["id"], 1990, "capture-cross-tenant", "capture-real-1"),
        ("tenant-a", first_order["id"], 1991, "capture-bad-amount", "capture-real-1"),
        ("tenant-a", first_order["id"], 1990, "capture-extra-money", "capture-real-2"),
    ]:
        with pytest.raises(DomainError) as failure:
            lab["service"].record_payment(tenant_id=tenant, order_id=order, amount_minor=amount, event_id=event, payment_id=capture)
        assert failure.value.status == 409
    assert len(db_rows(lab, "payment_events")) == 2
    assert len(db_rows(lab, "payment_captures")) == 1


def test_body_budget_and_invalid_command_contract(lab):
    assert lab["client"].post("/api/v1/orders", headers=headers(lab, key="big"), content=b"x" * 17000).status_code == 413
    order = create(lab).json()["data"]
    path = f"/api/v1/orders/{order['id']}/cancel"
    for body in [{}, {"expectedVersion": True}, {"expectedVersion": 1, "status": "paid"}]:
        assert lab["client"].post(path, headers=headers(lab), json=body).status_code == 422
    assert lab["client"].get("/api/v1/orders", headers={"Authorization": headers(lab)["Authorization"]}).status_code == 422


def test_concurrent_cancel_releases_inventory_once(lab):
    order = create(lab).json()["data"]
    def cancel(_):
        with httpx.Client(base_url=lab["url"], timeout=10, trust_env=False) as client:
            return client.post(f"/api/v1/orders/{order['id']}/cancel", headers=headers(lab), json={"expectedVersion": 1}).status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(cancel, range(2)))
    assert sorted(statuses) == [200, 409]
    assert db_rows(lab, "products")[0]["stock"] == 2
    assert len(db_rows(lab, "outbox")) == len(db_rows(lab, "audit_events")) == 2


def test_concurrent_payment_cancel_preserves_consistent_terminal_state(lab):
    order = create(lab).json()["data"]
    def cancel():
        with httpx.Client(base_url=lab["url"], timeout=10, trust_env=False) as client:
            return client.post(f"/api/v1/orders/{order['id']}/cancel", headers=headers(lab), json={"expectedVersion": 1}).status_code
    def payment():
        return lab["service"].record_payment(tenant_id="tenant-a", order_id=order["id"], event_id="racing-payment", amount_minor=1990)
    with ThreadPoolExecutor(max_workers=2) as pool:
        cancellation = pool.submit(cancel)
        paying = pool.submit(payment)
        status, paid = cancellation.result(), paying.result()
    with lab["store"].connect() as conn:
        row = conn.execute("SELECT status,payment_status FROM orders WHERE id=?", (order["id"],)).fetchone()
        stock = conn.execute("SELECT stock FROM products WHERE tenant_id='tenant-a'").fetchone()[0]
    if status == 200:
        assert (row["status"], row["payment_status"], stock) == ("cancelled", "refund_pending", 2)
    else:
        assert status == 409
        assert (row["status"], row["payment_status"], stock) == ("paid", "paid", 1)
    assert paid["status"] == row["status"]

