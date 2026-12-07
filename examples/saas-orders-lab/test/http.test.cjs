const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { once } = require('node:events');
const { createDomain } = require('../shared/domain.cjs');
const { issueToken } = require('../shared/auth.cjs');
const { createServer } = require('../node/server.cjs');
const { createApplication } = require('../dist/app.js');
const secret = 'http-test-only-' + 's'.repeat(48);
const payload = { items: [{ skuId: 'sku-1', quantity: 1 }] };
async function fixture(context, implementation) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'saas-http-'));
  const domain = createDomain(path.join(directory, 'orders.sqlite'));
  const logs = [];
  let server, app;
  if (implementation === 'node') {
    server = createServer({ domain, secret, logger: value => logs.push(value) });
    server.listen(0, '127.0.0.1'); await once(server, 'listening');
  } else {
    app = await createApplication({ domain, secret, logger: value => logs.push(value) });
    await app.listen(0, '127.0.0.1'); server = app.getHttpServer();
  }
  context.after(async () => {
    if (app) await app.close(); else { server.closeIdleConnections(); await new Promise(resolve => server.close(resolve)); }
    domain.close(); fs.rmSync(directory, { recursive: true, force: true });
  });
  const url = 'http://127.0.0.1:' + server.address().port;
  function headers(sub = 'buyer-a', tenant = 'tenant-a') { return { authorization: 'Bearer ' + issueToken(sub, secret), 'x-tenant-id': tenant, 'content-type': 'application/json' }; }
  async function request(method, route, { body, sub = 'buyer-a', tenant = 'tenant-a', extra = {}, raw, anonymous = false } = {}) {
    const result = await fetch(url + route, { method, headers: { ...(anonymous ? {} : headers(sub, tenant)), ...extra }, body: raw !== undefined ? raw : body === undefined ? undefined : JSON.stringify(body) });
    return { status: result.status, body: await result.json(), requestId: result.headers.get('x-request-id') };
  }
  async function create(key = 'create', options = {}) { return request('POST', '/api/v1/orders', { body: payload, extra: { 'idempotency-key': key }, ...options }); }
  return { domain, logs, request, create };
}
for (const implementation of ['node', 'nest']) {
  test(implementation + ': public health and global authentication/membership boundaries', async context => {
    const api = await fixture(context, implementation);
    assert.equal((await api.request('GET', '/health', { anonymous: true })).status, 200);
    assert.equal((await api.request('GET', '/api/v1/orders', { anonymous: true })).status, 401);
    const expired = issueToken('buyer-a', secret, { now: 1 });
    for (const value of [expired, issueToken('buyer-a', secret) + 'x']) assert.equal((await api.request('GET', '/api/v1/orders', { extra: { authorization: 'Bearer ' + value } })).status, 401);
    assert.equal((await api.request('GET', '/api/v1/orders', { tenant: 'tenant-b' })).status, 403);
    assert.equal((await api.request('POST', '/api/v1/orders', { anonymous: true, raw: '{' })).status, 401);
    const ok = await api.request('GET', '/api/v1/orders');
    assert.match(ok.requestId, /^[a-f0-9-]+$/);
    assert.equal(ok.body.data.total, 0);
    assert.equal(JSON.stringify(api.logs).includes('Bearer'), false);
    api.domain.setMembership('buyer-a', 'tenant-a', false);
    assert.equal((await api.request('GET', '/api/v1/orders')).status, 403);
  });
  test(implementation + ': bounded JSON and strict schema reject client authority and coercion', async context => {
    const api = await fixture(context, implementation);
    for (const body of [{ ...payload, totalMinor: 1 }, { items: [{ skuId: 'sku-1', quantity: '1' }] }, { items: [{ skuId: 'sku-1', quantity: 0 }] }, { items: [{ skuId: 'sku-1', quantity: 1.5 }] }, { items: [payload.items[0], payload.items[0]] }, { items: [] }, null]) {
      assert.equal((await api.create('invalid', { body })).status, 422);
    }
    assert.equal((await api.create('missing', { extra: {} })).status, 422);
    assert.equal((await api.request('POST', '/api/v1/orders', { raw: '{', extra: { 'idempotency-key': 'bad-json' } })).status, 422);
    assert.equal((await api.create('media', { extra: { 'content-type': 'text/plain' } })).status, 415);
    assert.equal((await api.request('POST', '/api/v1/orders', { raw: JSON.stringify({ noise: 'x'.repeat(17000) }) })).status, 413);
    assert.equal((await api.request('GET', '/api/v1/orders?pageSize=101')).status, 422);
    assert.equal(api.domain.inspect('tenant-a').stock, 2);
  });
  test(implementation + ': tenant/owner isolation and canonical idempotency survive HTTP', async context => {
    const api = await fixture(context, implementation);
    const first = await api.create('same');
    assert.equal(first.status, 201); const order = first.body.data;
    assert.equal(order.totalMinor, 1990); assert.equal(order.status, 'pending_payment');
    const replay = await api.create('same');
    assert.equal(replay.status, 200); assert.deepEqual(replay.body.data, order);
    assert.equal((await api.create('same', { body: { items: [{ skuId: 'sku-1', quantity: 2 }] } })).status, 409);
    assert.equal((await api.request('GET', '/api/v1/orders/' + order.id, { sub: 'buyer-b' })).status, 404);
    assert.equal((await api.request('GET', '/api/v1/orders/' + order.id, { sub: 'buyer-b', tenant: 'tenant-b' })).status, 404);
    assert.equal((await api.request('GET', '/api/v1/orders', { sub: 'buyer-b' })).body.data.total, 0);
    assert.equal((await api.request('GET', '/api/v1/orders', { sub: 'warehouse-a' })).body.data.total, 1);
    assert.equal(api.domain.inspect('tenant-a').stock, 1);
  });
  test(implementation + ': replay is the original snapshot after changes and concurrent retries create once', async context => {
    const api = await fixture(context, implementation);
    const attempts = await Promise.all([api.create('concurrent-key'), api.create('concurrent-key'), api.create('concurrent-key')]);
    assert.deepEqual(attempts.map(value => value.status).sort(), [200, 200, 201]);
    const original = attempts.find(value => value.status === 201).body.data;
    assert.equal(api.domain.inspect('tenant-a').orders, 1);
    assert.equal(api.domain.inspect('tenant-a').stock, 1);
    await api.request('POST', '/api/v1/orders/' + original.id + '/cancel', { body: { expectedVersion: 1 } });
    const replay = await api.create('concurrent-key');
    assert.equal(replay.status, 200); assert.deepEqual(replay.body.data, original);
    assert.equal((await api.request('GET', '/api/v1/orders/' + original.id)).body.data.status, 'cancelled');
    const second = (await api.create('paid-snapshot')).body.data;
    api.domain.applyPayment({ tenantId: 'tenant-a', orderId: second.id, eventId: 'event-snapshot', paymentId: 'payment-snapshot', amount: 1990 });
    assert.deepEqual((await api.create('paid-snapshot')).body.data, second);
    assert.equal((await api.request('GET', '/api/v1/orders/' + second.id)).body.data.status, 'paid');
  });
  test(implementation + ': command permission, trusted payment and optimistic state transitions', async context => {
    const api = await fixture(context, implementation), order = (await api.create()).body.data;
    const route = '/api/v1/orders/' + order.id;
    assert.equal((await api.request('POST', route + '/ship', { body: { expectedVersion: 1 } })).status, 403);
    assert.equal((await api.request('POST', route + '/ship', { sub: 'warehouse-a', body: { expectedVersion: 1 } })).status, 409);
    assert.equal((await api.request('POST', route + '/paid', { body: { expectedVersion: 1 } })).status, 404);
    const payment = { tenantId: 'tenant-a', orderId: order.id, eventId: 'e1', paymentId: 'p1', amount: 1990 };
    api.domain.applyPayment(payment); api.domain.applyPayment(payment);
    assert.equal((await api.request('POST', route + '/ship', { sub: 'warehouse-a', body: { expectedVersion: 1 } })).status, 409);
    const shipped = await api.request('POST', route + '/ship', { sub: 'warehouse-a', body: { expectedVersion: 2 } });
    assert.equal(shipped.status, 200); assert.equal(shipped.body.data.version, 3);
    assert.equal((await api.request('POST', route + '/receive', { sub: 'buyer-b', body: { expectedVersion: 3 } })).status, 404);
    const completed = await api.request('POST', route + '/receive', { body: { expectedVersion: 3 } });
    assert.equal(completed.body.data.status, 'completed');
    assert.equal((await api.request('POST', route + '/receive', { body: { expectedVersion: 4 } })).status, 409);
  });
  test(implementation + ': cancellation is once-only and HTTP contention does not oversell', async context => {
    const api = await fixture(context, implementation);
    const results = await Promise.all([api.create('a'), api.create('b'), api.create('c')]);
    assert.deepEqual(results.map(value => value.status).sort(), [201, 201, 409]);
    const order = results.find(value => value.status === 201).body.data;
    const route = '/api/v1/orders/' + order.id + '/cancel';
    assert.equal((await api.request('POST', route, { body: { expectedVersion: 9 } })).status, 409);
    assert.equal((await api.request('POST', route, { body: { expectedVersion: 1, status: 'paid' } })).status, 422);
    assert.equal((await api.request('POST', route, { body: { expectedVersion: 1 } })).body.data.status, 'cancelled');
    assert.equal((await api.request('POST', route, { body: { expectedVersion: 2 } })).status, 409);
    assert.equal(api.domain.inspect('tenant-a').stock, 1);
  });
}
