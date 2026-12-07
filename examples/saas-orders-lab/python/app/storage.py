from __future__ import annotations

from contextlib import contextmanager
from pathlib import Path
import sqlite3

SCHEMA = """
CREATE TABLE IF NOT EXISTS tenants(id TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, active INTEGER NOT NULL CHECK(active IN (0,1)));
CREATE TABLE IF NOT EXISTS login_credentials(
  user_id TEXT PRIMARY KEY REFERENCES users(id), username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS memberships(
  tenant_id TEXT NOT NULL REFERENCES tenants(id), user_id TEXT NOT NULL REFERENCES users(id),
  role TEXT NOT NULL CHECK(role IN ('buyer','warehouse')), PRIMARY KEY(tenant_id,user_id));
CREATE TABLE IF NOT EXISTS products(
  tenant_id TEXT NOT NULL REFERENCES tenants(id), sku_id TEXT NOT NULL,
  unit_price_minor INTEGER NOT NULL CHECK(unit_price_minor>0),
  stock INTEGER NOT NULL CHECK(stock>=0), PRIMARY KEY(tenant_id,sku_id));
CREATE TABLE IF NOT EXISTS orders(
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id),
  buyer_id TEXT NOT NULL REFERENCES users(id), status TEXT NOT NULL
    CHECK(status IN ('pending_payment','paid','shipped','completed','cancelled')),
  payment_status TEXT NOT NULL CHECK(payment_status IN ('unpaid','paid','refund_pending')),
  total_minor INTEGER NOT NULL CHECK(total_minor>0), currency TEXT NOT NULL CHECK(currency='CNY'),
  version INTEGER NOT NULL CHECK(version>=1), created_at TEXT NOT NULL,
  UNIQUE(tenant_id,id));
CREATE TABLE IF NOT EXISTS order_items(
  tenant_id TEXT NOT NULL, order_id TEXT NOT NULL, sku_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity>0), unit_price_minor INTEGER NOT NULL CHECK(unit_price_minor>0),
  PRIMARY KEY(order_id,sku_id),
  FOREIGN KEY(tenant_id,order_id) REFERENCES orders(tenant_id,id),
  FOREIGN KEY(tenant_id,sku_id) REFERENCES products(tenant_id,sku_id));
CREATE TABLE IF NOT EXISTS idempotency(
  tenant_id TEXT NOT NULL, user_id TEXT NOT NULL, operation TEXT NOT NULL, key TEXT NOT NULL,
  fingerprint TEXT NOT NULL, response_json TEXT NOT NULL,
  PRIMARY KEY(tenant_id,user_id,operation,key));
CREATE TABLE IF NOT EXISTS audit_events(
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, order_id TEXT NOT NULL,
  actor_id TEXT NOT NULL, action TEXT NOT NULL, version INTEGER NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS outbox(
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, order_id TEXT NOT NULL,
  event_type TEXT NOT NULL, payload_json TEXT NOT NULL, created_at TEXT NOT NULL,
  published_at TEXT);
CREATE TABLE IF NOT EXISTS payment_events(
  event_id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, response_json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS payment_captures(
  payment_id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, order_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL, amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
  currency TEXT NOT NULL CHECK(currency='CNY'), response_json TEXT NOT NULL,
  UNIQUE(tenant_id,order_id),
  FOREIGN KEY(tenant_id,order_id) REFERENCES orders(tenant_id,id));
CREATE INDEX IF NOT EXISTS orders_scope ON orders(tenant_id,buyer_id,created_at,id);
"""


class Store:
    def __init__(self, filename: str | Path):
        self.filename = Path(filename).resolve()
        self.filename.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as conn:
            conn.executescript(SCHEMA)
            for tenant in ["tenant-a", "tenant-b"]:
                conn.execute("INSERT OR IGNORE INTO tenants VALUES(?)", (tenant,))
                # Never reset existing stock on process restart.
                conn.execute("INSERT OR IGNORE INTO products VALUES(?,?,?,?)", (tenant, "sku-1", 1990, 2))
            for user in ["buyer-a", "buyer-b", "warehouse-a"]:
                conn.execute("INSERT OR IGNORE INTO users VALUES(?,1)", (user,))
            # Seed once: deleting memberships for revocation must survive restarting.
            conn.execute("CREATE TABLE IF NOT EXISTS fixture_meta(version INTEGER PRIMARY KEY)")
            if conn.execute("SELECT 1 FROM fixture_meta WHERE version=1").fetchone() is None:
                conn.executemany("INSERT INTO memberships VALUES(?,?,?)", [
                    ("tenant-a", "buyer-a", "buyer"), ("tenant-a", "buyer-b", "buyer"),
                    ("tenant-b", "buyer-b", "buyer"), ("tenant-a", "warehouse-a", "warehouse"),
                ])
                conn.execute("INSERT INTO fixture_meta VALUES(1)")

    @contextmanager
    def connect(self):
        conn = sqlite3.connect(self.filename, timeout=5, isolation_level=None)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys=ON")
        conn.execute("PRAGMA busy_timeout=5000")
        try:
            yield conn
        finally:
            conn.close()

    @contextmanager
    def transaction(self):
        with self.connect() as conn:
            conn.execute("BEGIN IMMEDIATE")
            try:
                yield conn
                conn.execute("COMMIT")
            except BaseException:
                conn.execute("ROLLBACK")
                raise

