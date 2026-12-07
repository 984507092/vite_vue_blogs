import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createNotesApi } from '../src/core/api.ts';
import { createNotesRepository } from '../src/core/repository.ts';
test('Route Handler service shares validated CRUD, session boundary and revision protection', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'next-api-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  const api = createNotesApi(createNotesRepository(join(directory, 'notes.json')),
    request => ['alice', 'bob'].includes(request.headers.get('x-test-user')) ? request.headers.get('x-test-user') : null);
  const request = (method, body, user = 'alice', origin = 'http://127.0.0.1:3600') => new Request('http://127.0.0.1:3600/api/notes', {
    method, headers: { 'x-test-user': user, origin, 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  assert.equal((await api.list(request('GET', undefined, ''))).status, 401);
  assert.equal((await api.create(request('POST', { title: 'x', body: 'y' }, 'alice', 'https://evil.example'))).status, 403);
  assert.equal((await api.create(request('POST', { title: '', body: 'y' }))).status, 400);
  const createdResponse = await api.create(request('POST', { title: '<script>literal</script>', body: 'text', tags: ['next'] }));
  assert.equal(createdResponse.status, 201);
  const { data: created } = await createdResponse.json();
  assert.equal((await api.get(request('GET', undefined, 'bob'), created.id)).status, 404);
  assert.equal((await api.update(request('PUT', { title: 'changed', body: 'text', tags: [], revision: 9 }), created.id)).status, 409);
  const updated = await api.update(request('PUT', { title: 'changed', body: 'text', tags: [], revision: 1 }), created.id);
  assert.equal((await updated.json()).data.revision, 2);
  assert.equal((await api.remove(request('DELETE', { revision: 1 }), created.id)).status, 409);
  assert.equal((await api.remove(request('DELETE', { revision: 2 }), created.id)).status, 200);
  assert.equal((await api.get(request('GET'), created.id)).status, 404);
});
