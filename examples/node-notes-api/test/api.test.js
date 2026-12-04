import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createNotesServer } from '../src/app.js';
import { NoteStore } from '../src/store.js';

async function fixture(context) {
  const directory = await mkdtemp(join(tmpdir(), 'node-notes-'));
  const file = join(directory, 'notes.json');
  const store = await NoteStore.open(file);
  const server = createNotesServer({ store, logger: () => {} });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(async () => {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await store.flush();
    await rm(directory, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, method = 'GET', body) => {
    const response = await fetch(base + path, {
      method,
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, headers: response.headers, body: response.status === 204 ? null : await response.json() };
  };
  return { call, base, file, store };
}

test('CRUD writes durable notes and removes them', async context => {
  const { call, file } = await fixture(context);
  const created = await call('/api/notes', 'POST', { title: '  第一条  ', content: '学习 Node', tags: ['node', 'node'] });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.title, '第一条');
  assert.deepEqual(created.body.data.tags, ['node']);
  const identifier = created.body.data.id;
  assert.equal(created.headers.get('location'), `/api/notes/${identifier}`);
  assert.equal((await call(`/api/notes/${identifier}`)).body.data.content, '学习 Node');
  assert.equal((await call(`/api/notes/${identifier}`, 'PATCH', { title: '已更新' })).body.data.title, '已更新');
  const reopened = await NoteStore.open(file);
  assert.equal((await reopened.get(identifier)).title, '已更新');
  assert.equal((await call(`/api/notes/${identifier}`, 'DELETE')).status, 204);
  assert.equal((await call(`/api/notes/${identifier}`)).status, 404);
});

test('search, tag and pagination share the same filtered total', async context => {
  const { call } = await fixture(context);
  await call('/api/notes', 'POST', { title: 'Node 入门', tags: ['node'] });
  await call('/api/notes', 'POST', { title: 'Node Stream', tags: ['node'] });
  await call('/api/notes', 'POST', { title: 'Vue 入门', tags: ['vue'] });
  const result = await call('/api/notes?q=node&tag=node&page=2&limit=1');
  assert.equal(result.status, 200);
  assert.equal(result.body.total, 2);
  assert.equal(result.body.data.length, 1);
  assert.equal(result.body.page, 2);
});

test('concurrent creates do not lose writes and survive reopening', async context => {
  const { call, file } = await fixture(context);
  const results = await Promise.all(Array.from({ length: 12 }, (_, index) => call('/api/notes', 'POST', { title: `笔记 ${index}` })));
  assert.ok(results.every(result => result.status === 201));
  const reopened = await NoteStore.open(file);
  assert.equal((await reopened.list({ page: 1, limit: 100, q: '', tag: '' })).total, 12);
});

test('invalid fields, unknown fields and invalid pagination are rejected', async context => {
  const { call } = await fixture(context);
  for (const body of [{ title: '' }, { title: 42 }, { title: '标题', admin: true }, { title: '标题', tags: [1] }, []]) {
    assert.equal((await call('/api/notes', 'POST', body)).status, 400);
  }
  for (const query of ['page=0', 'limit=101', 'page=1.2', 'page=1&page=2']) {
    assert.equal((await call(`/api/notes?${query}`)).status, 400);
  }
});

test('malformed JSON, media type and byte limit have distinct errors', async context => {
  const { base } = await fixture(context);
  const send = (body, type = 'application/json') => fetch(base + '/api/notes', { method: 'POST', headers: { 'content-type': type }, body });
  assert.equal((await send('{')).status, 400);
  assert.equal((await send('{}', 'text/plain')).status, 415);
  assert.equal((await send(JSON.stringify({ title: '中文'.repeat(10000) }))).status, 413);
});

test('health, missing route and unsupported method are explicit', async context => {
  const { call } = await fixture(context);
  assert.equal((await call('/health')).body.status, 'ok');
  assert.equal((await call('/missing')).status, 404);
  assert.equal((await call('/api/notes', 'PUT', { title: 'x' })).status, 405);
});

test('corrupted storage fails startup without replacing the file', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'node-notes-corrupt-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  const file = join(directory, 'notes.json');
  await writeFile(file, '{broken');
  await assert.rejects(() => NoteStore.open(file), /JSON/);
});
