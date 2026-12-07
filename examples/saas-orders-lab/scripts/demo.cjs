const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { issueToken } = require('../shared/auth.cjs');
const { createDomain } = require('../shared/domain.cjs');
async function main() {
  const base = process.env.DEMO_URL || 'http://127.0.0.1:3520';
  async function call(path, subject, body, key) {
    const response = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + issueToken(subject, process.env.TOKEN_SECRET), 'x-tenant-id': 'tenant-a', 'content-type': 'application/json', ...(key ? { 'idempotency-key': key } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const result = await response.json();
    if (!response.ok) throw new Error('HTTP ' + response.status + ' ' + JSON.stringify(result));
    return result.data;
  }
  const key = randomUUID(), input = { items: [{ skuId: 'sku-1', quantity: 1 }] };
  const created = await call('/api/v1/orders', 'buyer-a', input, key);
  assert.equal((await call('/api/v1/orders', 'buyer-a', input, key)).id, created.id);
  console.log('HTTP created/replayed:', created.id, created.status, created.totalMinor);
  const domain = createDomain(process.env.ORDERS_DB || '.data/orders.sqlite');
  let paid;
  try { paid = domain.applyPayment({ tenantId: 'tenant-a', orderId: created.id, eventId: randomUUID(), paymentId: randomUUID(), amount: created.totalMinor }); }
  finally { domain.close(); }
  console.log('Trusted local fixture:', paid.status, 'version', paid.version);
  const shipped = await call('/api/v1/orders/' + created.id + '/ship', 'warehouse-a', { expectedVersion: paid.version });
  const completed = await call('/api/v1/orders/' + created.id + '/receive', 'buyer-a', { expectedVersion: shipped.version });
  assert.equal(completed.status, 'completed');
  console.log('HTTP warehouse→buyer:', shipped.status, '→', completed.status, 'version', completed.version);
}
void main().catch(error => { console.error(error.message); process.exitCode = 1; });
