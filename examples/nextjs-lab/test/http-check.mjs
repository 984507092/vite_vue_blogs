import assert from 'node:assert/strict';
const base = process.env.NEXT_LAB_BASE_URL ?? 'http://127.0.0.1:3600';
const code = process.env.TEACHING_LOGIN_CODE;
if (!code) throw new Error('Set TEACHING_LOGIN_CODE to the running local server value');
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('HTTP check only permits loopback');
const health = await fetch(base + '/api/health');
assert.equal(health.status, 200);
assert.equal((await health.json()).version, 'nextjs-lab-1');
async function login(user) {
  const response = await fetch(base + '/api/session', { method: 'POST',
    headers: { origin: base, 'content-type': 'application/json' }, body: JSON.stringify({ user, code }) });
  assert.equal(response.status, 200);
  return response.headers.get('set-cookie').split(';')[0];
}
const alice = await login('alice');
const bob = await login('bob');
const send = (path, method, body, cookie = alice) => fetch(base + path, {
  method, headers: { origin: base, cookie, 'content-type': 'application/json' },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
let id;
try {
  assert.equal((await fetch(base + '/api/notes')).status, 401);
  assert.equal((await send('/api/notes', 'POST', { title: '', body: 'invalid' })).status, 400);
  assert.equal((await send('/api/notes', 'POST', { title: 'Over UTF-8 limit', body: '中'.repeat(4001), tags: [] })).status, 400);
  assert.equal((await send('/api/notes', 'POST', { title: 'Over transport limit', body: '中'.repeat(12000), tags: [] })).status, 413);
  const created = await send('/api/notes', 'POST', { title: 'HTTP acceptance', body: '中'.repeat(4000), tags: ['acceptance'] });
  assert.equal(created.status, 201);
  const note = (await created.json()).data;
  id = note.id;
  assert.equal((await send('/api/notes/' + id, 'GET', undefined, bob)).status, 404);
  const page = await send('/notes/' + id, 'GET');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /HTTP acceptance/);
  const changed = await send('/api/notes/' + id, 'PUT', { title: 'HTTP changed', body: 'updated', tags: [], revision: 1 });
  assert.equal(changed.status, 200);
  assert.equal((await send('/api/notes/' + id, 'DELETE', { revision: 1 })).status, 409);
  assert.equal((await send('/api/notes/' + id, 'DELETE', { revision: 2 })).status, 200);
  assert.equal((await send('/api/notes/' + id, 'GET')).status, 404);
  id = undefined;
  console.log('Real Next HTTP: session, UTF-8 boundary, transport limit, CRUD, revision conflict, ownership and SSR passed');
} finally {
  if (id) {
    const response = await send('/api/notes/' + id, 'GET');
    if (response.ok) await send('/api/notes/' + id, 'DELETE', { revision: (await response.json()).data.revision });
  }
}
