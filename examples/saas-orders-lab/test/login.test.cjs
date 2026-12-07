const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { DatabaseSync } = require('node:sqlite');
const { createDomain } = require('../shared/domain.cjs');
const { createServer } = require('../node/server.cjs');
const { createApplication } = require('../dist/app.js');
const { createLoginServer } = require('../node/login-first.cjs');
const secret = 'login-tests-' + 's'.repeat(48);
const password = 'learning-' + 'p'.repeat(32);
test('complete minimal Node login file also verifies credentials over real HTTP', async context => {
  const domain = createDomain(':memory:');
  const server = createLoginServer({ domain, secret, learningLoginPassword: password });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  context.after(async () => { server.closeIdleConnections(); await new Promise(resolve => server.close(resolve)); domain.close(); });
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'buyer-a', password }) });
  assert.equal(response.status, 200); assert.equal((await response.json()).data.user.id, 'buyer-a');
});
async function fixture(context, implementation, options = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'saas-login-'));
  const file = path.join(directory, 'orders.sqlite');
  const domain = createDomain(file), logs = [];
  let app, server;
  const config = { domain, secret, learningLoginPassword: password, logger: value => logs.push(value), ...options };
  if (implementation === 'node') { server = createServer(config); server.listen(0, '127.0.0.1'); await once(server, 'listening'); }
  else { app = await createApplication(config); await app.listen(0, '127.0.0.1'); server = app.getHttpServer(); }
  context.after(async () => { if (app) await app.close(); else { server.closeIdleConnections(); await new Promise(resolve => server.close(resolve)); } domain.close(); fs.rmSync(directory, { recursive: true, force: true }); });
  const base = 'http://127.0.0.1:' + server.address().port;
  async function login(body = { username: 'buyer-a', password }, raw) {
    const response = await fetch(base + '/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: raw ?? JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  }
  return { domain, file, logs, base, login };
}
for (const implementation of ['node', 'nest']) {
  test(implementation + ': public login verifies a password and token reaches protected orders', async context => {
    const api = await fixture(context, implementation);
    const result = await api.login();
    assert.equal(result.status, 200);
    assert.equal(result.body.data.tokenType, 'Bearer'); assert.equal(result.body.data.expiresIn, 600);
    assert.deepEqual(result.body.data.user, { id: 'buyer-a', username: 'buyer-a' });
    const response = await fetch(api.base + '/api/v1/orders', { headers: { authorization: 'Bearer ' + result.body.data.accessToken, 'x-tenant-id': 'tenant-a' } });
    assert.equal(response.status, 200); assert.equal((await response.json()).data.total, 0);
    assert.equal(JSON.stringify(api.logs).includes(password), false);
    assert.equal(JSON.stringify(result.body).includes(password), false);
    const withoutToken = await fetch(api.base + '/api/v1/orders'); assert.equal(withoutToken.status, 401); await withoutToken.arrayBuffer();
  });
  test(implementation + ': wrong and unknown credentials have the same 401; strict input remains 422/413', async context => {
    const api = await fixture(context, implementation);
    const wrong = await api.login({ username: 'buyer-a', password: 'wrong' });
    const unknown = await api.login({ username: 'nobody', password });
    assert.equal(wrong.status, 401); assert.deepEqual(unknown, wrong);
    for (const body of [null, {}, { username: 'buyer-a', password, role: 'warehouse' }, { username: 'buyer-a', password: 12 }, { username: 'buyer-a', password: '' }]) assert.equal((await api.login(body)).status, 422);
    assert.equal((await api.login({}, '{')).status, 422);
    assert.equal((await api.login({ username: 'buyer-a', password: 'x'.repeat(17000) })).status, 413);
  });
  test(implementation + ': absent login configuration is 503 rather than a default password', async context => {
    const api = await fixture(context, implementation, { learningLoginPassword: undefined });
    assert.equal((await api.login()).status, 503);
  });
  test(implementation + ': local failures and concurrent scrypt work are bounded', async context => {
    const api = await fixture(context, implementation);
    for (let i = 0; i < 5; i++) assert.equal((await api.login({ username: 'buyer-a', password: 'wrong' })).status, 401);
    assert.equal((await api.login()).status, 429);
  });
  test(implementation + ': only a bounded number of login hashes run concurrently', async context => {
    const api = await fixture(context, implementation);
    const results = await Promise.all(Array.from({ length: 10 }, () => api.login()));
    assert.ok(results.some(result => result.status === 200));
    assert.ok(results.some(result => result.status === 429));
    assert.ok(results.every(result => [200, 429].includes(result.status)));
  });
  test(implementation + ': salted credentials are persisted and restart does not reset them', async context => {
    const api = await fixture(context, implementation);
    assert.equal((await api.login()).status, 200);
    const db = new DatabaseSync(api.file);
    try {
      const rows = db.prepare('SELECT * FROM credentials ORDER BY username').all();
      assert.equal(rows.length, 3);
      assert.equal(new Set(rows.map(row => row.salt)).size, 3);
      assert.equal(JSON.stringify(rows).includes(password), false);
      assert.ok(rows.every(row => /^[a-f0-9]{128}$/.test(row.password_hash)));
    } finally { db.close(); }
    const reopened = createDomain(api.file);
    try {
      reopened.seedCredentials('changed-' + 'q'.repeat(32));
      const { createLoginService } = require('../shared/login.cjs');
      const login = createLoginService({ domain: reopened, secret, learningLoginPassword: 'changed-' + 'q'.repeat(32) });
      assert.equal((await login.login({ username: 'buyer-a', password }, 'local')).user.id, 'buyer-a');
      await assert.rejects(login.login({ username: 'buyer-a', password: 'changed-' + 'q'.repeat(32) }, 'local'), error => error.status === 401);
    } finally { reopened.close(); }
  });
}
