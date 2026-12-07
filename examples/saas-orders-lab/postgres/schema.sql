-- PostgreSQL 17 reference schema. Run in a fresh database; not a migration.
BEGIN;
CREATE TABLE tenants (
  id text PRIMARY KEY,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended'))
);
CREATE TABLE users (id text PRIMARY KEY, subject text NOT NULL UNIQUE);
CREATE TABLE memberships (
  tenant_id text NOT NULL REFERENCES tenants(id),
  user_id text NOT NULL REFERENCES users(id),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
  permission_version bigint NOT NULL DEFAULT 1 CHECK (permission_version > 0),
  PRIMARY KEY (tenant_id,user_id)
);
CREATE INDEX memberships_user_idx ON memberships(user_id,tenant_id);
CREATE TABLE roles (
  tenant_id text NOT NULL REFERENCES tenants(id),
  id text NOT NULL,
  display_name text NOT NULL,
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE permissions (key text PRIMARY KEY);
CREATE TABLE role_permissions (
  tenant_id text NOT NULL,
  role_id text NOT NULL,
  permission_key text NOT NULL REFERENCES permissions(key),
  PRIMARY KEY (tenant_id,role_id,permission_key),
  FOREIGN KEY (tenant_id,role_id) REFERENCES roles(tenant_id,id)
);
CREATE INDEX role_permissions_key_idx ON role_permissions(permission_key);
CREATE TABLE member_roles (
  tenant_id text NOT NULL,
  user_id text NOT NULL,
  role_id text NOT NULL,
  PRIMARY KEY (tenant_id,user_id,role_id),
  FOREIGN KEY (tenant_id,user_id) REFERENCES memberships(tenant_id,user_id),
  FOREIGN KEY (tenant_id,role_id) REFERENCES roles(tenant_id,id)
);
CREATE INDEX member_roles_role_idx ON member_roles(tenant_id,role_id);
CREATE TABLE menus (
  tenant_id text NOT NULL REFERENCES tenants(id),
  id text NOT NULL,
  parent_id text,
  label text NOT NULL,
  route_name text NOT NULL,
  required_permission text REFERENCES permissions(key),
  PRIMARY KEY (tenant_id,id),
  FOREIGN KEY (tenant_id,parent_id) REFERENCES menus(tenant_id,id)
);
CREATE INDEX menus_parent_idx ON menus(tenant_id,parent_id);
CREATE INDEX menus_permission_idx ON menus(required_permission);
CREATE TABLE tenant_entitlements (
  tenant_id text NOT NULL REFERENCES tenants(id),
  feature_key text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  policy_version bigint NOT NULL DEFAULT 1 CHECK (policy_version > 0),
  PRIMARY KEY (tenant_id,feature_key)
);
CREATE TABLE products (
  tenant_id text NOT NULL REFERENCES tenants(id),
  id text NOT NULL,
  name text NOT NULL,
  price_minor bigint NOT NULL CHECK (price_minor >= 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE inventory (
  tenant_id text NOT NULL,
  sku_id text NOT NULL,
  available integer NOT NULL CHECK (available >= 0),
  reserved integer NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  sold integer NOT NULL DEFAULT 0 CHECK (sold >= 0),
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  PRIMARY KEY (tenant_id,sku_id),
  FOREIGN KEY (tenant_id,sku_id) REFERENCES products(tenant_id,id)
);
CREATE TABLE orders (
  tenant_id text NOT NULL,
  id text NOT NULL,
  buyer_id text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending_payment','paid','shipped','completed','cancelled')),
  payment_status text NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','paid','refund_pending','partially_refunded','refunded')),
  total_minor bigint NOT NULL CHECK (total_minor >= 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  FOREIGN KEY (tenant_id,buyer_id) REFERENCES memberships(tenant_id,user_id)
);
CREATE INDEX orders_buyer_page_idx ON orders(tenant_id,buyer_id,created_at DESC,id DESC);
CREATE INDEX orders_expiry_idx ON orders(expires_at,tenant_id,id) WHERE status='pending_payment';
CREATE TABLE order_items (
  tenant_id text NOT NULL,
  order_id text NOT NULL,
  line_no integer NOT NULL CHECK (line_no > 0),
  sku_id text NOT NULL,
  name_snapshot text NOT NULL,
  unit_price_minor bigint NOT NULL CHECK (unit_price_minor >= 0),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 999),
  PRIMARY KEY (tenant_id,order_id,line_no),
  UNIQUE (tenant_id,order_id,sku_id),
  FOREIGN KEY (tenant_id,order_id) REFERENCES orders(tenant_id,id),
  FOREIGN KEY (tenant_id,sku_id) REFERENCES products(tenant_id,id)
);
CREATE INDEX order_items_sku_idx ON order_items(tenant_id,sku_id);
CREATE TABLE inventory_reservations (
  tenant_id text NOT NULL,
  order_id text NOT NULL,
  sku_id text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  status text NOT NULL CHECK (status IN ('reserved','consumed','released')),
  PRIMARY KEY (tenant_id,order_id,sku_id),
  FOREIGN KEY (tenant_id,order_id) REFERENCES orders(tenant_id,id),
  FOREIGN KEY (tenant_id,sku_id) REFERENCES inventory(tenant_id,sku_id)
);
CREATE INDEX reservations_sku_idx ON inventory_reservations(tenant_id,sku_id,status);
CREATE TABLE payment_events (
  provider text NOT NULL,
  merchant_account text NOT NULL,
  event_id text NOT NULL,
  tenant_id text NOT NULL,
  order_id text NOT NULL,
  payment_id text NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider,merchant_account,event_id),
  FOREIGN KEY (tenant_id,order_id) REFERENCES orders(tenant_id,id)
);
CREATE INDEX payment_events_order_idx ON payment_events(tenant_id,order_id);
CREATE TABLE payment_captures (
  provider text NOT NULL,
  merchant_account text NOT NULL,
  payment_id text NOT NULL,
  tenant_id text NOT NULL,
  order_id text NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  refunded_minor bigint NOT NULL DEFAULT 0 CHECK (refunded_minor >= 0 AND refunded_minor <= amount_minor),
  PRIMARY KEY (provider,merchant_account,payment_id),
  UNIQUE (tenant_id,order_id,provider,merchant_account,payment_id),
  FOREIGN KEY (tenant_id,order_id) REFERENCES orders(tenant_id,id)
);
CREATE INDEX captures_order_idx ON payment_captures(tenant_id,order_id);
CREATE TABLE refunds (
  tenant_id text NOT NULL,
  id text NOT NULL,
  order_id text NOT NULL,
  provider text NOT NULL,
  merchant_account text NOT NULL,
  payment_id text NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  status text NOT NULL CHECK (status IN ('requested','processing','succeeded','failed')),
  provider_refund_id text,
  PRIMARY KEY (tenant_id,id),
  FOREIGN KEY (tenant_id,order_id) REFERENCES orders(tenant_id,id),
  FOREIGN KEY (tenant_id,order_id,provider,merchant_account,payment_id)
    REFERENCES payment_captures(tenant_id,order_id,provider,merchant_account,payment_id),
  UNIQUE (provider,merchant_account,provider_refund_id)
);
CREATE INDEX refunds_order_idx ON refunds(tenant_id,order_id,status);
CREATE TABLE shipments (
  tenant_id text NOT NULL,
  order_id text NOT NULL,
  carrier text NOT NULL,
  tracking_number text NOT NULL,
  shipped_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,order_id),
  FOREIGN KEY (tenant_id,order_id) REFERENCES orders(tenant_id,id)
);
CREATE TABLE idempotency_records (
  tenant_id text NOT NULL,
  user_id text NOT NULL,
  operation text NOT NULL,
  key text NOT NULL CHECK (length(key) BETWEEN 1 AND 128),
  request_hash text NOT NULL,
  order_id text NOT NULL,
  response_status integer NOT NULL,
  response_body jsonb NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id,user_id,operation,key),
  FOREIGN KEY (tenant_id,order_id) REFERENCES orders(tenant_id,id),
  FOREIGN KEY (tenant_id,user_id) REFERENCES memberships(tenant_id,user_id)
);
CREATE INDEX idempotency_order_idx ON idempotency_records(tenant_id,order_id);
CREATE TABLE order_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id text NOT NULL,
  order_id text NOT NULL,
  actor_id text NOT NULL,
  command text NOT NULL,
  from_status text,
  to_status text NOT NULL,
  version bigint NOT NULL,
  request_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id,order_id) REFERENCES orders(tenant_id,id),
  UNIQUE (tenant_id,order_id,version)
);
CREATE TABLE outbox (
  id text PRIMARY KEY,
  tenant_id text NOT NULL,
  order_id text NOT NULL,
  aggregate_version bigint NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  lease_until timestamptz,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  FOREIGN KEY (tenant_id,order_id) REFERENCES orders(tenant_id,id),
  UNIQUE (tenant_id,order_id,aggregate_version,event_type)
);
CREATE INDEX outbox_pending_idx ON outbox(created_at,id) WHERE published_at IS NULL;
CREATE INDEX outbox_order_idx ON outbox(tenant_id,order_id);
CREATE TABLE consumer_inbox (
  consumer_name text NOT NULL,
  event_id text NOT NULL,
  tenant_id text NOT NULL REFERENCES tenants(id),
  processed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (consumer_name,event_id)
);
COMMIT;

-- Optional RLS example for orders. Apply equivalent policy to every tenant-owned
-- table before relying on it; this single policy is NOT full database isolation.
-- ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE orders FORCE ROW LEVEL SECURITY;
-- CREATE POLICY orders_tenant ON orders
-- USING (tenant_id = current_setting('app.tenant_id', true))
-- WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
-- Request transaction after membership validation:
-- SELECT set_config('app.tenant_id', $1, true);
-- Application login must not be superuser/table owner/BYPASSRLS.
