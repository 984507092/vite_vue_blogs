from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import json
import re
import sqlite3
from uuid import uuid4

from .errors import DomainError
from .storage import Store

PERMISSIONS = {
    "buyer": frozenset({"orders:read", "orders:create", "orders:cancel", "orders:receive"}),
    "warehouse": frozenset({"orders:read", "orders:ship"}),
}
MAX_SAFE = 9007199254740991


@dataclass(frozen=True)
class Actor:
    user_id: str
    tenant_id: str


def canonical(value) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def fingerprint(value) -> str:
    return hashlib.sha256(canonical(value).encode("utf-8")).hexdigest()


class OrderService:
    def __init__(self, store: Store):
        self.store = store
        # Test-only in-process fault injection; no request/config can set this.
        self.fail_after_stock = False

    def role(self, conn, actor: Actor, permission: str) -> str:
        row = conn.execute("""SELECT m.role FROM memberships m JOIN users u ON u.id=m.user_id
          WHERE m.tenant_id=? AND m.user_id=? AND u.active=1""", (actor.tenant_id, actor.user_id)).fetchone()
        if row is None or permission not in PERMISSIONS.get(row["role"], ()):
            raise DomainError(403, "FORBIDDEN", "Tenant membership and route permission are required")
        return row["role"]

    def authorize(self, actor: Actor, permission: str) -> None:
        with self.store.connect() as conn:
            self.role(conn, actor, permission)

    def _load(self, conn, tenant_id: str, order_id: str, buyer_id: str | None = None):
        sql = "SELECT * FROM orders WHERE tenant_id=? AND id=?"
        args = [tenant_id, order_id]
        if buyer_id is not None:
            sql += " AND buyer_id=?"
            args.append(buyer_id)
        row = conn.execute(sql, args).fetchone()
        if row is None:
            raise DomainError(404, "NOT_FOUND", "Order not found")
        return row

    def _view(self, conn, row):
        items = conn.execute("SELECT sku_id,quantity,unit_price_minor FROM order_items WHERE tenant_id=? AND order_id=? ORDER BY sku_id", (row["tenant_id"], row["id"])).fetchall()
        return {"id": row["id"], "tenantId": row["tenant_id"], "buyerId": row["buyer_id"],
                "items": [{"skuId": x["sku_id"], "quantity": x["quantity"], "unitPriceMinor": x["unit_price_minor"]} for x in items],
                "totalMinor": row["total_minor"], "currency": row["currency"], "status": row["status"],
                "paymentStatus": row["payment_status"], "version": row["version"], "createdAt": row["created_at"]}

    def _event(self, conn, row, actor_id: str, event_type: str):
        now = datetime.now(timezone.utc).isoformat()
        conn.execute("INSERT INTO audit_events VALUES(?,?,?,?,?,?,?)", (str(uuid4()), row["tenant_id"], row["id"], actor_id, event_type, row["version"], now))
        event_id = str(uuid4())
        payload = canonical({"eventId": event_id, "schemaVersion": 1, "orderId": row["id"],
                             "tenantId": row["tenant_id"], "orderVersion": row["version"], "type": event_type})
        conn.execute("INSERT INTO outbox VALUES(?,?,?,?,?,?,NULL)", (event_id, row["tenant_id"], row["id"], event_type, payload, now))

    def create(self, actor: Actor, items: list[dict], key: str):
        if not re.fullmatch(r"[A-Za-z0-9._:-]{1,128}", key):
            raise DomainError(422, "INVALID_KEY", "Idempotency-Key must contain 1..128 ASCII key characters")
        normalized = sorted(items, key=lambda item: item["skuId"])
        request_hash = fingerprint({"items": normalized})
        with self.store.transaction() as conn:
            self.role(conn, actor, "orders:create")
            previous = conn.execute("SELECT fingerprint,response_json FROM idempotency WHERE tenant_id=? AND user_id=? AND operation='orders:create' AND key=?", (actor.tenant_id, actor.user_id, key)).fetchone()
            if previous:
                if previous["fingerprint"] != request_hash:
                    raise DomainError(409, "IDEMPOTENCY_CONFLICT", "The key is already bound to another request")
                return json.loads(previous["response_json"]), False
            priced = []
            total = 0
            for item in normalized:
                product = conn.execute("SELECT * FROM products WHERE tenant_id=? AND sku_id=?", (actor.tenant_id, item["skuId"])).fetchone()
                if product is None:
                    raise DomainError(404, "SKU_NOT_FOUND", "Product not found in this tenant")
                total += product["unit_price_minor"] * item["quantity"]
                if total > MAX_SAFE:
                    raise DomainError(422, "AMOUNT_RANGE", "Total exceeds the safe integer protocol range")
                changed = conn.execute("UPDATE products SET stock=stock-? WHERE tenant_id=? AND sku_id=? AND stock>=?", (item["quantity"], actor.tenant_id, item["skuId"], item["quantity"])).rowcount
                if changed != 1:
                    raise DomainError(409, "OUT_OF_STOCK", "Insufficient stock")
                priced.append((item["skuId"], item["quantity"], product["unit_price_minor"]))
            if self.fail_after_stock:
                raise RuntimeError("controlled failure after inventory reservation")
            order_id, created = str(uuid4()), datetime.now(timezone.utc).isoformat()
            conn.execute("INSERT INTO orders VALUES(?,?,?,'pending_payment','unpaid',?,'CNY',1,?)", (order_id, actor.tenant_id, actor.user_id, total, created))
            conn.executemany("INSERT INTO order_items VALUES(?,?,?,?,?)", [(actor.tenant_id, order_id, *item) for item in priced])
            row = self._load(conn, actor.tenant_id, order_id)
            self._event(conn, row, actor.user_id, "OrderCreated")
            response = self._view(conn, row)
            conn.execute("INSERT INTO idempotency VALUES(?,?,'orders:create',?,?,?)", (actor.tenant_id, actor.user_id, key, request_hash, canonical(response)))
            return response, True

    def list(self, actor: Actor):
        with self.store.connect() as conn:
            role = self.role(conn, actor, "orders:read")
            sql = "SELECT * FROM orders WHERE tenant_id=?"
            args = [actor.tenant_id]
            if role == "buyer":
                sql += " AND buyer_id=?"
                args.append(actor.user_id)
            # Teaching endpoint is bounded. Production pagination needs a stable cursor contract.
            rows = conn.execute(sql + " ORDER BY created_at DESC,id DESC LIMIT 100", args).fetchall()
            return [self._view(conn, row) for row in rows]

    def get(self, actor: Actor, order_id: str):
        with self.store.connect() as conn:
            role = self.role(conn, actor, "orders:read")
            row = self._load(conn, actor.tenant_id, order_id, actor.user_id if role == "buyer" else None)
            return self._view(conn, row)

    def command(self, actor: Actor, order_id: str, command: str, expected: int):
        rules = {"cancel": ("pending_payment", "cancelled", "OrderCancelled"),
                 "ship": ("paid", "shipped", "OrderShipped"),
                 "receive": ("shipped", "completed", "OrderCompleted")}
        if command not in rules:
            raise DomainError(404, "NOT_FOUND", "Command not found")
        with self.store.transaction() as conn:
            self.role(conn, actor, "orders:" + command)
            row = self._load(conn, actor.tenant_id, order_id, None if command == "ship" else actor.user_id)
            source, target, event_type = rules[command]
            if row["version"] != expected:
                raise DomainError(409, "VERSION_CONFLICT", "Order version has changed")
            if row["status"] != source:
                raise DomainError(409, "STATE_CONFLICT", "Command is not allowed from the current state")
            changed = conn.execute("UPDATE orders SET status=?,version=version+1 WHERE tenant_id=? AND id=? AND version=? AND status=?", (target, actor.tenant_id, order_id, expected, source)).rowcount
            if changed != 1:
                raise DomainError(409, "VERSION_CONFLICT", "Order version has changed")
            if command == "cancel":
                conn.execute("""UPDATE products SET stock=stock+(SELECT quantity FROM order_items i
                  WHERE i.tenant_id=products.tenant_id AND i.sku_id=products.sku_id AND i.order_id=?)
                  WHERE tenant_id=? AND sku_id IN (SELECT sku_id FROM order_items WHERE order_id=?)""", (order_id, actor.tenant_id, order_id))
            updated = self._load(conn, actor.tenant_id, order_id)
            self._event(conn, updated, actor.user_id, event_type)
            return self._view(conn, updated)

    def record_payment(self, *, tenant_id: str, order_id: str, event_id: str, amount_minor: int,
                       payment_id: str | None = None):
        """Trusted local adapter/CLI only. Deliberately not mounted as an HTTP endpoint."""
        payment_id = f"fixture-payment:{order_id}" if payment_id is None else payment_id
        if not re.fullmatch(r"[A-Za-z0-9._:-]{1,128}", event_id) or type(amount_minor) is not int or not 0 < amount_minor <= MAX_SAFE:
            raise DomainError(422, "PAYMENT_INPUT", "Invalid payment event")
        if not isinstance(payment_id, str) or not re.fullmatch(r"[A-Za-z0-9._:-]{1,128}", payment_id):
            raise DomainError(422, "PAYMENT_INPUT", "Invalid payment identity")
        capture_hash = fingerprint({"tenantId": tenant_id, "orderId": order_id, "amountMinor": amount_minor, "currency": "CNY"})
        request_hash = fingerprint({"paymentId": payment_id, "capture": capture_hash})
        with self.store.transaction() as conn:
            previous = conn.execute("SELECT * FROM payment_events WHERE event_id=?", (event_id,)).fetchone()
            if previous:
                if previous["fingerprint"] != request_hash:
                    raise DomainError(409, "PAYMENT_EVENT_CONFLICT", "Payment event ID already has another payload")
                return json.loads(previous["response_json"])
            capture = conn.execute("SELECT * FROM payment_captures WHERE payment_id=?", (payment_id,)).fetchone()
            if capture:
                if capture["fingerprint"] != capture_hash:
                    raise DomainError(409, "PAYMENT_CAPTURE_CONFLICT", "Payment identity belongs to another capture payload")
                # A provider may emit multiple event IDs for one real capture.
                # Record the notification, without repeating the domain transition.
                conn.execute("INSERT INTO payment_events VALUES(?,?,?)", (event_id, request_hash, capture["response_json"]))
                return json.loads(capture["response_json"])
            row = self._load(conn, tenant_id, order_id)
            if row["total_minor"] != amount_minor:
                raise DomainError(409, "PAYMENT_AMOUNT", "Payment amount does not match server total")
            if row["payment_status"] != "unpaid":
                raise DomainError(409, "PAYMENT_ALREADY_RECORDED", "Another payment was already recorded")
            if row["status"] == "pending_payment":
                status, payment, event = "paid", "paid", "OrderPaid"
            elif row["status"] == "cancelled":
                status, payment, event = "cancelled", "refund_pending", "PaymentRefundRequested"
            else:
                raise DomainError(409, "STATE_CONFLICT", "Payment is not allowed from current state")
            changed = conn.execute("UPDATE orders SET status=?,payment_status=?,version=version+1 WHERE tenant_id=? AND id=? AND version=? AND payment_status='unpaid'", (status, payment, tenant_id, order_id, row["version"])).rowcount
            if changed != 1:
                raise DomainError(409, "VERSION_CONFLICT", "Order version has changed")
            updated = self._load(conn, tenant_id, order_id)
            self._event(conn, updated, "trusted-payment-fixture", event)
            response = self._view(conn, updated)
            conn.execute("INSERT INTO payment_captures VALUES(?,?,?,?,?,?,?)", (payment_id, tenant_id, order_id, capture_hash, amount_minor, "CNY", canonical(response)))
            conn.execute("INSERT INTO payment_events VALUES(?,?,?)", (event_id, request_hash, canonical(response)))
            return response

