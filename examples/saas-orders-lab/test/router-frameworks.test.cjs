const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { createDomain } = require('../shared/domain.cjs');
const password = 'framework-only-' + 'p'.repeat(32);
const secret = 'framework-only-' + 's'.repeat(48);
async function fixture(context, framework, configured = true) {
  const { createApp } = require('../' + framework + '/app.cjs');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'saas-router-'));
  const domain = createDomain(path.join(directory, 'orders.sqlite'));
  const logs = [];
  const app = createApp({ domain, secret, learningLoginPassword: configured ? password : undefined, logger: value => logs.push(value) });
  const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
  context.after(async () => { server.closeIdleConnections(); await new Promise(resolve => server.close(resolve)); domain.close(); fs.rmSync(directory, { recursive: true, force: true }); });
  const base = 'http://127.0.0.1:' + server.address().port;
  async function request(method, route, { body, raw, headers = {} } = {}) {
    const response = await fetch(base + route, { method, headers: { ...(body === undefined && raw === undefined ? {} : { 'content-type': 'application/json' }), ...headers }, body: raw === undefined ? body === undefined ? undefined : JSON.stringify(body) : raw });
    return { status: response.status, body: await response.json(), allow: response.headers.get('allow') };
  }
  const login = (body = { username: 'buyer-a', password }) => request('POST', '/api/v1/auth/login', { body });
  return { request, login, domain, logs };
}
for (const framework of ['express', 'koa']) {
  test(framework + ': mounted Router login is public and returned Bearer reads tenant orders', async context => {
    const api = await fixture(context, framework);
    const login = await api.login(); assert.equal(login.status, 200);
    assert.equal(login.body.data.tokenType, 'Bearer'); assert.equal(login.body.data.expiresIn, 600);
    assert.deepEqual(login.body.data.user, { id: 'buyer-a', username: 'buyer-a' });
    const token = login.body.data.accessToken;
    const headers = { authorization: 'Bearer ' + token, 'x-tenant-id': 'tenant-a' };
    const list = await api.request('GET', '/api/v1/orders?pageSize=1', { headers });
    assert.equal(list.status, 200); assert.equal(list.body.data.pageSize, 1); assert.equal(list.body.data.total, 0);
    assert.equal((await api.request('GET', '/api/v1/orders?pageSize=101', { headers })).status, 422);
    assert.equal((await api.request('GET', '/api/v1/orders', { headers: { ...headers, 'x-tenant-id': 'tenant-b' } })).status, 403);
    assert.equal((await api.request('GET', '/api/v1/orders')).status, 401);
    assert.equal(JSON.stringify(api.logs).includes(password), false);
    assert.equal(JSON.stringify(api.logs).includes(token), false);
  });
  test(framework + ': wrong/unknown credentials, strict fields and missing configuration have safe statuses', async context => {
    const api = await fixture(context, framework);
    const wrong = await api.login({ username: 'buyer-a', password: 'wrong' });
    assert.equal(wrong.status, 401); assert.deepEqual(await api.login({ username: 'nobody', password }), wrong);
    for (const body of [null, {}, { username: 'buyer-a', password: 7 }, { username: 'buyer-a', password, role: 'warehouse' }]) assert.equal((await api.login(body)).status, 422);
    const disabled = await fixture(context, framework, false); assert.equal((await disabled.login()).status, 503);
  });
  test(framework + ': malformed JSON, media types and large bodies are translated without leaking internals', async context => {
    const api = await fixture(context, framework);
    assert.equal((await api.request('POST', '/api/v1/auth/login', { raw: '{' })).status, 422);
    assert.equal((await api.request('POST', '/api/v1/auth/login', { raw: 'x', headers: { 'content-type': 'text/plain' } })).status, 415);
    assert.equal((await api.request('POST', '/api/v1/auth/login', { body: { username: 'buyer-a', password: 'x'.repeat(17000) } })).status, 413);
    assert.equal((await api.request('POST', '/api/v1/auth/login', { body: { username: 'buyer-a', password }, headers: { 'content-encoding': 'gzip' } })).status, 415);
  });
  test(framework + ': exact prefix and method registration do not expose similar routes or writes', async context => {
    const api = await fixture(context, framework);
    for (const route of ['/login', '/api/v1/login', '/api/v1/auth/login-old', '/api/v1/auth/login/extra']) assert.equal((await api.request('POST', route, { body: { username: 'buyer-a', password } })).status, 404);
    const wrongMethod = await api.request('GET', '/api/v1/auth/login');
    assert.equal(wrongMethod.status, framework === 'koa' ? 405 : 404);
    if (framework === 'koa') assert.ok(wrongMethod.allow.includes('POST'));
    const listWrite = await api.request('POST', '/api/v1/orders', { body: { items: [{ skuId: 'sku-1', quantity: 1 }] } });
    assert.equal(listWrite.status, framework === 'koa' ? 405 : 404);
    assert.equal(api.domain.inspect('tenant-a').orders, 0);
  });
  test(framework + ': server memberships constrain owner lists and can revoke an issued token', async context => {
    const api = await fixture(context, framework);
    const owner = api.domain.resolvePrincipal('buyer-a', 'tenant-a');
    api.domain.create(owner, { items: [{ skuId: 'sku-1', quantity: 1 }] }, 'scope');
    const other = (await api.login({ username: 'buyer-b', password })).body.data.accessToken;
    const headers = { authorization: 'Bearer ' + other, 'x-tenant-id': 'tenant-a' };
    assert.equal((await api.request('GET', '/api/v1/orders', { headers })).body.data.total, 0);
    api.domain.setMembership('buyer-b', 'tenant-a', false);
    assert.equal((await api.request('GET', '/api/v1/orders', { headers })).status, 403);
  });
  test(framework + ': shared failed-login budget stays active behind the framework Router', async context => {
    const api = await fixture(context, framework);
    for (let i = 0; i < 5; i++) assert.equal((await api.login({ username: 'buyer-a', password: 'wrong' })).status, 401);
    assert.equal((await api.login()).status, 429);
  });
}
