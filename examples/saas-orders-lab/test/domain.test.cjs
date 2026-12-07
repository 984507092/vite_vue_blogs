const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Worker } = require('node:worker_threads');
const { createDomain } = require('../shared/domain.cjs');
const { principalFor } = require('../shared/auth.cjs');
const buyer = principalFor('buyer-a', 'tenant-a');
const other = principalFor('buyer-b', 'tenant-a');
const foreign = principalFor('buyer-b', 'tenant-b');
const warehouse = principalFor('warehouse-a', 'tenant-a');
const input = { items: [{ skuId: 'sku-1', quantity: 1 }] };
function fixture(context, options = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'saas-domain-'));
  const domain = createDomain(path.join(directory, 'orders.sqlite'), options);
  context.after(() => { domain.close(); fs.rmSync(directory, { recursive: true, force: true }); });
  return domain;
}
test('tenant/owner scope, server price and idempotency are shared by all interfaces', context => {
  const domain = fixture(context);
  const first = domain.create(buyer, input, 'same-key');
  assert.equal(first.totalMinor, 1990);
  assert.equal(first.buyerId, 'buyer-a');
  assert.equal(domain.create(buyer, input, 'same-key').id, first.id);
  assert.throws(() => domain.create(buyer, { items: [{ skuId: 'sku-1', quantity: 2 }] }, 'same-key'), error => error.status === 409);
  assert.equal(domain.inspect('tenant-a').stock, 1);
  assert.throws(() => domain.get(other, first.id), error => error.status === 404);
  assert.throws(() => domain.get(foreign, first.id), error => error.status === 404);
  assert.equal(domain.list(foreign).total, 0);
  assert.throws(() => domain.create(buyer, { ...input, totalMinor: 1 }, 'injected'), error => error.status === 422);
});
test('commands enforce role, version and state; cancel restores reserved stock once', context => {
  const domain = fixture(context);
  const order = domain.create(buyer, input, 'cancel');
  assert.throws(() => domain.command(buyer, order.id, 'ship', 1), error => error.status === 403);
  assert.throws(() => domain.command(warehouse, order.id, 'ship', 1), error => error.status === 409);
  assert.throws(() => domain.command(buyer, order.id, 'cancel', 9), error => error.status === 409);
  const cancelled = domain.command(buyer, order.id, 'cancel', 1);
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.version, 2);
  assert.equal(domain.inspect('tenant-a').stock, 2);
  assert.throws(() => domain.command(buyer, order.id, 'cancel', 2), error => error.status === 409);
  assert.equal(domain.inspect('tenant-a').stock, 2);
});
test('trusted payment deduplicates callbacks and completes only allowed transitions', context => {
  const domain = fixture(context);
  const order = domain.create(buyer, input, 'paid');
  const payment = { tenantId: 'tenant-a', orderId: order.id, eventId: 'event-1', paymentId: 'payment-1', amount: 1990 };
  const paid = domain.applyPayment(payment);
  assert.equal(paid.status, 'paid');
  assert.equal(domain.applyPayment(payment).version, 2);
  assert.equal(domain.applyPayment({ ...payment, eventId: 'event-2' }).version, 2);
  assert.throws(() => domain.applyPayment({ ...payment, amount: 1 }), error => error.status === 409);
  assert.throws(() => domain.command(buyer, order.id, 'cancel', 2), error => error.status === 409);
  const shipped = domain.command(warehouse, order.id, 'ship', 2);
  assert.equal(shipped.version, 3);
  assert.equal(domain.command(buyer, order.id, 'receive', 3).status, 'completed');
  assert.equal(domain.inspect('tenant-a').outbox.length, 4);
});
test('late successful payment records compensation without reopening a cancelled order', context => {
  const domain = fixture(context);
  const order = domain.create(buyer, input, 'late');
  domain.command(buyer, order.id, 'cancel', 1);
  const late = domain.applyPayment({ tenantId: 'tenant-a', orderId: order.id, eventId: 'late-event', paymentId: 'late-payment', amount: 1990 });
  assert.equal(late.status, 'cancelled');
  assert.equal(late.paymentStatus, 'refund_pending');
  assert.equal(domain.inspect('tenant-a').stock, 2);
  assert.equal(domain.inspect('tenant-a').outbox.at(-1).type, 'PaymentRefundRequested');
});
test('fault injection rolls back inventory, order, idempotency, audit and outbox together', context => {
  let fail = true;
  const domain = fixture(context, { beforeCommit() { if (fail) throw new Error('injected failure'); } });
  assert.throws(() => domain.create(buyer, input, 'retry'), /injected failure/);
  const empty = domain.inspect('tenant-a');
  assert.equal(empty.stock, 2);
  assert.equal(empty.orders, 0);
  assert.equal(empty.idempotency, 0);
  assert.equal(empty.audit.length, 0);
  assert.equal(empty.outbox.length, 0);
  fail = false;
  assert.equal(domain.create(buyer, input, 'retry').version, 1);
});
test('separate SQLite worker connections never reserve more stock than available', async context => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'saas-workers-'));
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const file = path.join(directory, 'orders.sqlite');
  createDomain(file).close();
  const workers = Array.from({ length: 3 }, (_, index) => new Worker(path.join(__dirname, '../scripts/create-worker.cjs'), { workerData: { file, key: 'worker-' + index } }));
  context.after(() => Promise.all(workers.map(worker => worker.terminate())));
  const results = await Promise.all(workers.map(worker => new Promise((resolve, reject) => { worker.once('message', resolve); worker.once('error', reject); })));
  assert.equal(results.filter(result => result.ok).length, 2);
  assert.equal(results.filter(result => result.status === 409).length, 1);
  const reopened = createDomain(file);
  try { assert.equal(reopened.inspect('tenant-a').stock, 0); assert.equal(reopened.list(buyer).total, 2); }
  finally { reopened.close(); }
});
test('failed cancellation rolls status, restock, audit and outbox back', context => {
  let fail = false;
  const domain = fixture(context, { beforeCommit() { if (fail) throw new Error('cancel fault'); } });
  const order = domain.create(buyer, input, 'cancel-rollback');
  fail = true;
  assert.throws(() => domain.command(buyer, order.id, 'cancel', 1), /cancel fault/);
  assert.equal(domain.get(buyer, order.id).status, 'pending_payment');
  assert.equal(domain.inspect('tenant-a').stock, 1);
  assert.equal(domain.inspect('tenant-a').audit.length, 1);
  assert.equal(domain.inspect('tenant-a').outbox.length, 1);
});
test('failed payment leaves event reusable; a second payment reference cannot double-credit', context => {
  let fail = false;
  const domain = fixture(context, { beforeCommit() { if (fail) throw new Error('payment fault'); } });
  const order = domain.create(buyer, input, 'payment-rollback');
  const payment = { tenantId: 'tenant-a', orderId: order.id, eventId: 'event', paymentId: 'payment', amount: 1990 };
  fail = true;
  assert.throws(() => domain.applyPayment(payment), /payment fault/);
  assert.equal(domain.get(buyer, order.id).version, 1);
  fail = false;
  assert.equal(domain.applyPayment(payment).version, 2);
  assert.throws(() => domain.applyPayment({ ...payment, eventId: 'new-event', paymentId: 'second-payment' }), error => error.status === 409);
  assert.equal(domain.inspect('tenant-a').outbox.length, 2);
});
test('database membership revocation overrides an old principal and forged role', context => {
  const domain = fixture(context);
  const resolved = domain.resolvePrincipal('buyer-a', 'tenant-a');
  const order = domain.create(resolved, input, 'revocation');
  assert.throws(() => domain.command({ ...resolved, role: 'warehouse' }, order.id, 'ship', 1), error => error.status === 403);
  domain.setMembership('buyer-a', 'tenant-a', false);
  assert.throws(() => domain.get(resolved, order.id), error => error.status === 403);
  assert.throws(() => domain.command(resolved, order.id, 'cancel', 1), error => error.status === 403);
  assert.equal(domain.inspect('tenant-a').stock, 1);
  domain.setMembership('buyer-a', 'tenant-a', true);
  assert.equal(domain.get(resolved, order.id).version, 1);
});
test('creation snapshots persist across restart and legacy empty schema upgrades explicitly', context => {
  const { DatabaseSync } = require('node:sqlite');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'saas-migration-'));
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const file = path.join(directory, 'orders.sqlite');
  let domain = createDomain(file); domain.close();
  const legacy = new DatabaseSync(file); legacy.exec('ALTER TABLE idempotency DROP COLUMN response_json'); legacy.close();
  domain = createDomain(file);
  const original = domain.create(buyer, input, 'restart');
  domain.command(buyer, original.id, 'cancel', 1); domain.close();
  domain = createDomain(file);
  assert.deepEqual(domain.create(buyer, input, 'restart'), original);
  assert.equal(domain.get(buyer, original.id).status, 'cancelled'); domain.close();
  const impossible = new DatabaseSync(file); impossible.exec('ALTER TABLE idempotency DROP COLUMN response_json'); impossible.close();
  assert.throws(() => createDomain(file), /Legacy idempotency data has no creation snapshots/);
});
