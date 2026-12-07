import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { parseNoteInput, parseRevision, InputError } from '../src/core/validation.ts';
import { createNotesRepository, ConflictError, NotFoundError } from '../src/core/repository.ts';
import { createSessionToken, readSessionToken } from '../src/core/session.ts';
import { assertSameOrigin, readBoundedJson } from '../src/core/http.ts';

test('note input trims accepted data and rejects unsafe or excessive shape', () => {
  assert.deepEqual(parseNoteInput({ title: '  Next ', body: ' Server components ', tags: ['react', 'react', 'next'] }),
    { title: 'Next', body: 'Server components', tags: ['react', 'next'] });
  for (const input of [null, {}, { title: '', body: 'x' }, { title: 'x', body: 'x', owner: 'bob' },
    { title: 'x', body: 'x', tags: Array(7).fill('tag') }, { title: 'x', body: 'x'.repeat(12001) }]) {
    assert.throws(() => parseNoteInput(input), InputError);
  }
  assert.throws(() => parseRevision('1x'), InputError);
  assert.equal(parseRevision('2'), 2);
});

test('UTF-8 body boundary accepts 4000 Chinese characters and rejects one extra character', async () => {
  const accepted = { title: '中文边界', body: '中'.repeat(4000), tags: ['next'] };
  const parsed = parseNoteInput(accepted);
  assert.equal(Buffer.byteLength(parsed.body), 12000);
  const request = new Request('http://127.0.0.1:3600/api/notes', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(accepted),
  });
  assert.deepEqual(parseNoteInput(await readBoundedJson(request)), accepted);
  assert.throws(() => parseNoteInput({ ...accepted, body: '中'.repeat(4001) }), InputError);
  assert.throws(() => parseNoteInput({ ...accepted, body: '\u0000'.repeat(12000) }), InputError);
  const escaped = { ...accepted, body: '\\'.repeat(12000) };
  const escapedRequest = new Request(request.url, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(escaped),
  });
  assert.equal((parseNoteInput(await readBoundedJson(escapedRequest))).body.length, 12000);
});

async function fixture(context) {
  const directory = await mkdtemp(join(tmpdir(), 'nextjs-notes-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  return { file: join(directory, 'notes.json'), directory };
}

test('repository persists CRUD and isolates owners including existence', async context => {
  const { file } = await fixture(context);
  const repository = createNotesRepository(file);
  const created = await repository.create('alice', { title: 'RSC', body: 'server', tags: ['react'] });
  assert.equal((await repository.list('alice', '')).length, 1);
  assert.equal((await repository.list('bob', '')).length, 0);
  await assert.rejects(repository.get('bob', created.id), NotFoundError);
  const reopened = createNotesRepository(file);
  assert.equal((await reopened.get('alice', created.id)).body, 'server');
  const updated = await repository.update('alice', created.id, 1, { title: 'RSC updated', body: 'new', tags: [] });
  assert.equal(updated.revision, 2);
  await assert.rejects(repository.update('alice', created.id, 1, { title: 'stale', body: 'stale', tags: [] }), ConflictError);
  await repository.remove('alice', created.id, 2);
  await assert.rejects(repository.get('alice', created.id), NotFoundError);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), { version: 1, notes: [] });
});

test('serialized writes do not lose concurrent notes and snapshots cannot mutate storage', async context => {
  const { file } = await fixture(context);
  const repository = createNotesRepository(file);
  await Promise.all(Array.from({ length: 12 }, (_, index) => repository.create('alice', {
    title: 'note ' + index, body: 'body', tags: ['topic'],
  })));
  const snapshot = await repository.list('alice', '');
  assert.equal(snapshot.length, 12);
  snapshot[0].title = 'hacked';
  snapshot[0].tags.push('hacked');
  assert.equal((await repository.list('alice', 'hacked')).length, 0);
  assert.equal((await repository.list('alice', 'topic')).length, 12);
});

test('session signatures reject tampering, expiry and unknown payloads', () => {
  const secret = 's'.repeat(48);
  const token = createSessionToken('alice', secret, 1000);
  assert.equal(readSessionToken(token, secret, 1001).userId, 'alice');
  assert.equal(readSessionToken(token + 'x', secret, 1001), null);
  assert.equal(readSessionToken(token, 't'.repeat(48), 1001), null);
  assert.equal(readSessionToken(token, secret, 1000 + 8 * 60 * 60 * 1000), null);
  assert.equal(readSessionToken('invalid', secret, 1001), null);
  assert.throws(() => createSessionToken('mallory', secret), InputError);
});

test('mutation origin rejects missing or cross-origin requests', () => {
  const allowed = new Request('http://127.0.0.1:3600/api/notes', { method: 'POST', headers: { origin: 'http://127.0.0.1:3600' } });
  assert.doesNotThrow(() => assertSameOrigin(allowed));
  for (const origin of [undefined, 'https://untrusted.example', 'null']) {
    const headers = origin ? { origin } : {};
    assert.throws(() => assertSameOrigin(new Request(allowed.url, { method: 'POST', headers })), InputError);
  }
});

test('JSON boundary enforces actual streamed bytes and media type', async () => {
  const make = (body, type = 'application/json') => new Request('http://127.0.0.1:3600/api/notes', {
    method: 'POST', body, headers: { 'content-type': type },
  });
  assert.deepEqual(await readBoundedJson(make('{"title":"Next"}')), { title: 'Next' });
  await assert.rejects(readBoundedJson(make('{')), InputError);
  await assert.rejects(readBoundedJson(make('{}', 'text/plain')), InputError);
  await assert.rejects(readBoundedJson(make('"'.concat('中'.repeat(12000), '"'))), InputError);
});

test('repository rejects a write exceeding its read budget without replacing the valid file', async context => {
  const { file } = await fixture(context);
  const input = { title: 'Full body', body: 'x'.repeat(12000), tags: [] };
  const notes = [];
  const date = new Date().toISOString();
  const make = () => ({ ...input, id: randomUUID(), owner: 'alice', revision: 1, createdAt: date, updatedAt: date });
  let serialized = JSON.stringify({ version: 1, notes }, null, 2);
  while (true) {
    const next = make();
    const candidate = JSON.stringify({ version: 1, notes: [...notes, next] }, null, 2);
    if (Buffer.byteLength(candidate) > 8 * 1024 * 1024) break;
    notes.push(next);
    serialized = candidate;
  }
  await writeFile(file, serialized);
  const repository = createNotesRepository(file);
  await assert.rejects(repository.create('alice', input), error =>
    error instanceof InputError && /8 MiB/.test(error.message));
  assert.equal((await repository.list('alice', '')).length, notes.length);
  assert.ok(Buffer.byteLength(await readFile(file, 'utf8')) <= 8 * 1024 * 1024);
});
