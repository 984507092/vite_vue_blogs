const { DatabaseSync } = require('node:sqlite');
const { randomUUID, createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { fail } = require('./errors.cjs');
const { assertPermission, principalFromMembership } = require('./auth.cjs');
const { object, createInput, idempotencyKey, listInput } = require('./validation.cjs');
const { hashPassword } = require('./password.cjs');
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function createDomain(file, options = {}) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS credentials (username TEXT PRIMARY KEY, subject TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, password_hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS memberships (subject TEXT NOT NULL, tenant_id TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('buyer','warehouse')), active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), PRIMARY KEY(subject,tenant_id));
    CREATE TABLE IF NOT EXISTS products (tenant_id TEXT NOT NULL, sku TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>0), stock INTEGER NOT NULL CHECK(stock>=0), PRIMARY KEY(tenant_id,sku));
    CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, owner TEXT NOT NULL, status TEXT NOT NULL, payment_status TEXT NOT NULL, version INTEGER NOT NULL, total INTEGER NOT NULL, items TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS orders_scope ON orders(tenant_id,owner,created_at,id);
    CREATE TABLE IF NOT EXISTS idempotency (tenant_id TEXT NOT NULL, subject TEXT NOT NULL, operation TEXT NOT NULL, key TEXT NOT NULL, request_hash TEXT NOT NULL, order_id TEXT NOT NULL REFERENCES orders(id), response_json TEXT NOT NULL, PRIMARY KEY(tenant_id,subject,operation,key));
    CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, tenant_id TEXT NOT NULL, order_id TEXT NOT NULL REFERENCES orders(id), actor TEXT NOT NULL, action TEXT NOT NULL, version INTEGER NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS outbox (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, order_id TEXT NOT NULL REFERENCES orders(id), type TEXT NOT NULL, payload TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS payments (tenant_id TEXT NOT NULL, payment_id TEXT NOT NULL, order_id TEXT NOT NULL REFERENCES orders(id), amount INTEGER NOT NULL, PRIMARY KEY(tenant_id,payment_id), UNIQUE(tenant_id,order_id));
    CREATE TABLE IF NOT EXISTS payment_events (tenant_id TEXT NOT NULL, event_id TEXT NOT NULL, request_hash TEXT NOT NULL, order_id TEXT NOT NULL REFERENCES orders(id), PRIMARY KEY(tenant_id,event_id));`);
  const seed = db.prepare('INSERT OR IGNORE INTO products VALUES (?,?,?,?)');
  const columns = db.prepare('PRAGMA table_info(idempotency)').all();
  if (!columns.some(column => column.name === 'response_json')) {
    // An old response cannot be reconstructed after state changes. Do not invent it.
    if (db.prepare('SELECT count(*) AS n FROM idempotency').get().n > 0) {
      db.close();
      throw new Error('Legacy idempotency data has no creation snapshots. Keep the file for export and choose a new ORDERS_DB; automatic historical reconstruction is unsupported.');
    }
    db.exec('ALTER TABLE idempotency ADD COLUMN response_json TEXT');
  }
  for (const tenant of ['tenant-a', 'tenant-b']) seed.run(tenant, 'sku-1', 1990, 2);
  const seedMembership = db.prepare('INSERT OR IGNORE INTO memberships VALUES (?,?,?,1)');
  for (const entry of [['buyer-a', 'tenant-a', 'buyer'], ['buyer-b', 'tenant-a', 'buyer'], ['buyer-b', 'tenant-b', 'buyer'], ['warehouse-a', 'tenant-a', 'warehouse']]) seedMembership.run(...entry);
  function resolvePrincipal(sub, tenantId) {
    if (typeof sub !== 'string' || typeof tenantId !== 'string') fail(403, 'TENANT_FORBIDDEN', 'Select an allowed X-Tenant-Id');
    const member = db.prepare('SELECT role FROM memberships WHERE subject=? AND tenant_id=? AND active=1').get(sub, tenantId);
    if (!member) fail(403, 'TENANT_FORBIDDEN', 'Select an allowed X-Tenant-Id');
    return principalFromMembership(sub, tenantId, member.role);
  }
  function seedCredentials(password) {
    if (typeof password !== 'string' || password.length < 16 || password.length > 128) throw new Error('LEARNING_LOGIN_PASSWORD must have 16..128 characters; run npm run setup-login locally');
    const entries = ['buyer-a', 'buyer-b', 'warehouse-a'].filter(username => !getCredential(username)).map(username => ({ username, ...hashPassword(password) }));
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const entry of entries) db.prepare('INSERT OR IGNORE INTO credentials VALUES (?,?,?,?)').run(entry.username, entry.username, entry.salt, entry.passwordHash);
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  // Internal credential repository methods: never return these rows from HTTP.
  function getCredential(username) { return db.prepare('SELECT username,subject,salt,password_hash FROM credentials WHERE username=?').get(username); }
  function authorize(principal, permission) { return assertPermission(resolvePrincipal(principal?.sub, principal?.tenantId), permission); }
  // Trusted administration/test hook; never exposed by either HTTP controller.
  function setMembership(sub, tenantId, active) {
    if (typeof active !== 'boolean') fail(422, 'VALIDATION', 'active must be boolean');
    const result = db.prepare('UPDATE memberships SET active=? WHERE subject=? AND tenant_id=?').run(active ? 1 : 0, sub, tenantId);
    if (result.changes !== 1) fail(404, 'NOT_FOUND', 'Membership not found');
  }
  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try { const result = work(); options.beforeCommit?.(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  function record(row, actor, action, type) {
    const at = new Date().toISOString();
    db.prepare('INSERT INTO audit(tenant_id,order_id,actor,action,version,created_at) VALUES (?,?,?,?,?,?)').run(row.tenant_id, row.id, actor, action, row.version, at);
    db.prepare('INSERT INTO outbox(id,tenant_id,order_id,type,payload,created_at) VALUES (?,?,?,?,?,?)').run(randomUUID(), row.tenant_id, row.id, type, JSON.stringify({ orderId: row.id, version: row.version, status: row.status, paymentStatus: row.payment_status }), at);
  }
  function raw(tenant, id) { return db.prepare('SELECT * FROM orders WHERE tenant_id=? AND id=?').get(tenant, id); }
  function view(row) { return { id: row.id, tenantId: row.tenant_id, buyerId: row.owner, status: row.status, paymentStatus: row.payment_status, version: row.version, totalMinor: row.total, items: JSON.parse(row.items), createdAt: row.created_at }; }
  function visible(principal, id) {
    const row = raw(principal.tenantId, id);
    if (!row || (principal.role !== 'warehouse' && row.owner !== principal.sub)) fail(404, 'NOT_FOUND', 'Order not found');
    return row;
  }
  function createWithOutcome(principal, input, key) {
    const canonical = createInput(input), requestHash = hash(canonical);
    idempotencyKey(key);
    return transaction(() => {
      const p = authorize(principal, 'orders:create');
      const previous = db.prepare("SELECT * FROM idempotency WHERE tenant_id=? AND subject=? AND operation='create' AND key=?").get(p.tenantId, p.sub, key);
      if (previous) {
        if (previous.request_hash !== requestHash) fail(409, 'IDEMPOTENCY_CONFLICT', 'Key was used for a different request');
        return { order: JSON.parse(previous.response_json), replayed: true };
      }
      let total = 0;
      const items = canonical.items.map(item => {
        const product = db.prepare('SELECT * FROM products WHERE tenant_id=? AND sku=?').get(p.tenantId, item.skuId);
        if (!product) fail(422, 'UNKNOWN_SKU', 'Unknown product');
        const subtotal = product.price * item.quantity;
        total += subtotal;
        if (!Number.isSafeInteger(total)) fail(422, 'AMOUNT_RANGE', 'Amount exceeds safe integer range');
        const changed = db.prepare('UPDATE products SET stock=stock-? WHERE tenant_id=? AND sku=? AND stock>=?').run(item.quantity, p.tenantId, item.skuId, item.quantity);
        if (changed.changes !== 1) fail(409, 'OUT_OF_STOCK', 'Not enough stock');
        return { ...item, unitPriceMinor: product.price, subtotalMinor: subtotal };
      });
      const id = randomUUID();
      db.prepare('INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?)').run(id, p.tenantId, p.sub, 'pending_payment', 'unpaid', 1, total, JSON.stringify(items), new Date().toISOString());
      const row = raw(p.tenantId, id);
      const order = view(row);
      db.prepare("INSERT INTO idempotency(tenant_id,subject,operation,key,request_hash,order_id,response_json) VALUES (?,?,'create',?,?,?,?)").run(p.tenantId, p.sub, key, requestHash, id, JSON.stringify(order));
      record(row, p.sub, 'create', 'OrderCreated');
      return { order, replayed: false };
    });
  }
  function create(principal, input, key) { return createWithOutcome(principal, input, key).order; }
  function get(principal, id) { return view(visible(authorize(principal, 'orders:read'), id)); }
  function list(principal, query = {}) {
    const p = authorize(principal, 'orders:read'), { page, pageSize } = listInput(query);
    const where = p.role === 'warehouse' ? 'tenant_id=?' : 'tenant_id=? AND owner=?';
    const params = p.role === 'warehouse' ? [p.tenantId] : [p.tenantId, p.sub];
    const total = db.prepare('SELECT count(*) AS n FROM orders WHERE ' + where).get(...params).n;
    const items = db.prepare('SELECT * FROM orders WHERE ' + where + ' ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?').all(...params, pageSize, (page - 1) * pageSize).map(view);
    return { items, total, page, pageSize };
  }
  function command(principal, id, action, expectedVersion) {
    if (!['cancel', 'ship', 'receive'].includes(action)) fail(404, 'NOT_FOUND', 'Command not found');
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) fail(422, 'VALIDATION', 'Invalid expectedVersion');
    return transaction(() => {
      const p = authorize(principal, 'orders:' + action);
      const row = visible(p, id);
      if (row.version !== expectedVersion) fail(409, 'VERSION_CONFLICT', 'Refresh the order before retrying');
      const transitions = { cancel: ['pending_payment', 'cancelled'], ship: ['paid', 'shipped'], receive: ['shipped', 'completed'] };
      const [from, to] = transitions[action];
      if (row.status !== from) fail(409, 'STATE_CONFLICT', 'Command is not allowed in the current state');
      const result = db.prepare('UPDATE orders SET status=?,version=version+1 WHERE tenant_id=? AND id=? AND version=? AND status=?').run(to, p.tenantId, id, expectedVersion, from);
      if (result.changes !== 1) fail(409, 'VERSION_CONFLICT', 'Order changed concurrently');
      if (action === 'cancel') for (const item of JSON.parse(row.items)) db.prepare('UPDATE products SET stock=stock+? WHERE tenant_id=? AND sku=?').run(item.quantity, p.tenantId, item.skuId);
      const updated = raw(p.tenantId, id);
      record(updated, p.sub, action, { cancel: 'OrderCancelled', ship: 'OrderShipped', receive: 'OrderCompleted' }[action]);
      return view(updated);
    });
  }
  // Trusted adapter only: no HTTP route exposes this method.
  function applyPayment(input) {
    object(input, ['tenantId', 'orderId', 'eventId', 'paymentId', 'amount']);
    for (const key of ['tenantId', 'orderId', 'eventId', 'paymentId']) if (typeof input[key] !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(input[key])) fail(422, 'VALIDATION', 'Invalid payment identifier');
    if (!Number.isSafeInteger(input.amount) || input.amount < 1) fail(422, 'VALIDATION', 'Invalid payment amount');
    const canonical = { tenantId: input.tenantId, orderId: input.orderId, eventId: input.eventId, paymentId: input.paymentId, amount: input.amount };
    return transaction(() => {
      const row = raw(input.tenantId, input.orderId);
      if (!row) fail(404, 'NOT_FOUND', 'Order not found');
      const previous = db.prepare('SELECT * FROM payment_events WHERE tenant_id=? AND event_id=?').get(input.tenantId, input.eventId);
      const fingerprint = hash(canonical);
      if (previous) { if (previous.request_hash !== fingerprint) fail(409, 'PAYMENT_CONFLICT', 'Event payload changed'); return view(row); }
      if (input.amount !== row.total) fail(409, 'PAYMENT_AMOUNT', 'Payment amount differs from server total');
      const payment = db.prepare('SELECT * FROM payments WHERE tenant_id=? AND (payment_id=? OR order_id=?)').all(input.tenantId, input.paymentId, input.orderId);
      if (payment.some(value => value.payment_id !== input.paymentId || value.order_id !== input.orderId || value.amount !== input.amount)) fail(409, 'PAYMENT_CONFLICT', 'Payment reference is already associated');
      db.prepare('INSERT INTO payment_events VALUES (?,?,?,?)').run(input.tenantId, input.eventId, fingerprint, input.orderId);
      if (payment.length) return view(row);
      if (!['pending_payment', 'cancelled'].includes(row.status)) fail(409, 'STATE_CONFLICT', 'Cannot apply a new payment in the current state');
      db.prepare('INSERT INTO payments VALUES (?,?,?,?)').run(input.tenantId, input.paymentId, input.orderId, input.amount);
      const late = row.status === 'cancelled';
      db.prepare('UPDATE orders SET status=?,payment_status=?,version=version+1 WHERE tenant_id=? AND id=? AND version=?').run(late ? 'cancelled' : 'paid', late ? 'refund_pending' : 'paid', input.tenantId, input.orderId, row.version);
      const updated = raw(input.tenantId, input.orderId);
      record(updated, 'trusted-payment-adapter', 'payment', late ? 'PaymentRefundRequested' : 'OrderPaid');
      return view(updated);
    });
  }
  function inspect(tenant) {
    return { stock: db.prepare('SELECT stock FROM products WHERE tenant_id=? AND sku=?').get(tenant, 'sku-1')?.stock,
      orders: db.prepare('SELECT count(*) AS n FROM orders WHERE tenant_id=?').get(tenant).n,
      idempotency: db.prepare('SELECT count(*) AS n FROM idempotency WHERE tenant_id=?').get(tenant).n,
      audit: db.prepare('SELECT * FROM audit WHERE tenant_id=? ORDER BY id').all(tenant),
      outbox: db.prepare('SELECT * FROM outbox WHERE tenant_id=? ORDER BY rowid').all(tenant) };
  }
  return { create, createWithOutcome, get, list, command, applyPayment, resolvePrincipal, setMembership, seedCredentials, getCredential, inspect, close: () => db.close() };
}
module.exports = { createDomain };
