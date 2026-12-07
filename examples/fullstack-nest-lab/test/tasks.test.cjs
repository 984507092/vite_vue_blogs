const assert = require('node:assert/strict');
const { test, beforeEach, afterEach } = require('node:test');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { createApplication } = require('../dist/app.js');

const tokens = { DEMO_TOKEN_ALICE: 'test-alice-token', DEMO_TOKEN_BOB: 'test-bob-token' };
let directory, databaseFile, app, base;

async function openApplication() {
  app = await createApplication({ ...tokens, DATABASE_FILE: databaseFile });
  await app.listen(0, '127.0.0.1');
  base = await app.getUrl();
}
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'workspacehub-nest-'));
  databaseFile = join(directory, 'tasks.sqlite');
  await openApplication();
});
afterEach(async () => {
  if (app) await app.close();
  await rm(directory, { recursive: true, force: true });
});

async function request(method, path, body, options = {}) {
  const headers = { 'content-type': 'application/json' };
  if (options.actor !== null) headers.authorization = `Bearer ${options.actor === 'bob' ? tokens.DEMO_TOKEN_BOB : tokens.DEMO_TOKEN_ALICE}`;
  if (options.key !== undefined) headers['idempotency-key'] = options.key;
  if (options.authorization !== undefined) headers.authorization = options.authorization;
  const response = await fetch(`${base}/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, body: await response.json() };
}
async function create(title = 'Read Nest', options = {}) {
  const response = await request('POST', '/tasks', { title }, { key: 'create-1', ...options });
  assert.equal(response.status, 201);
  return response.body.task;
}

test('health endpoints are public and probe the initialized database', async () => {
  assert.deepEqual(await request('GET', '/health/live', undefined, { actor: null }), { status: 200, body: { status: 'ok' } });
  assert.deepEqual(await request('GET', '/health/ready', undefined, { actor: null }), { status: 200, body: { status: 'ready' } });
});

test('missing, malformed and unknown bearer identities receive 401', async () => {
  for (const options of [{ actor: null }, { authorization: 'Bearer unknown' }, { authorization: 'Basic test' }, { authorization: 'Bearer test-alice-token extra' }]) {
    assert.equal((await request('GET', '/tasks', undefined, options)).status, 401);
  }
});

test('creation normalizes title and defaults while preserving body whitespace', async () => {
  const response = await request('POST', '/tasks', { title: '  Learn Nest  ', body: '  notes\n' }, { key: 'normalization' });
  assert.equal(response.status, 201);
  assert.deepEqual(response.body.task, { id: response.body.task.id, owner: 'alice', title: 'Learn Nest', body: '  notes\n', status: 'todo', version: 1 });
  assert.match(response.body.task.id, /^[0-9a-f-]{36}$/);
});

test('creation rejects invalid fields, types, lengths and unknown input without writes', async () => {
  const invalid = [
    {}, { title: '' }, { title: '  ' }, { title: 12 }, { title: 'x'.repeat(121) },
    { title: 'ok', body: null }, { title: 'ok', body: 12 }, { title: 'ok', body: 'x'.repeat(10001) },
    { title: 'ok', status: 'blocked' }, { title: 'ok', status: null },
    { title: 'ok', owner: 'bob' }, { title: 'ok', version: 1 }, null, [],
  ];
  for (const body of invalid) assert.equal((await request('POST', '/tasks', body, { key: 'invalid' })).status, 400);
  assert.deepEqual((await request('GET', '/tasks')).body, { tasks: [] });
});

test('idempotency keys are required and bounded', async () => {
  for (const key of [undefined, '', 'a'.repeat(129), 'bad key']) {
    assert.equal((await request('POST', '/tasks', { title: 'x' }, { key })).status, 400);
  }
});

test('normalized retries replay the same snapshot with 200 and conflicting reuse gets 409', async () => {
  const first = await request('POST', '/tasks', { title: '  Same  ' }, { key: 'repeat' });
  assert.equal(first.status, 201);
  const replay = await request('POST', '/tasks', { title: 'Same', body: '', status: 'todo' }, { key: 'repeat' });
  assert.equal(replay.status, 200);
  assert.deepEqual(replay.body, first.body);
  assert.equal((await request('POST', '/tasks', { title: 'Changed' }, { key: 'repeat' })).status, 409);
  assert.equal((await request('GET', '/tasks')).body.tasks.length, 1);
});

test('request key ownership and task listing isolate Alice from Bob', async () => {
  const alice = await create('Alice task', { key: 'shared' });
  const bob = await create('Bob task', { key: 'shared', actor: 'bob' });
  assert.notEqual(alice.id, bob.id);
  assert.deepEqual((await request('GET', '/tasks')).body.tasks, [alice]);
  assert.deepEqual((await request('GET', '/tasks', undefined, { actor: 'bob' })).body.tasks, [bob]);
  assert.equal((await request('PATCH', `/tasks/${alice.id}`, { status: 'done', version: 1 }, { actor: 'bob' })).status, 404);
  assert.equal((await request('PATCH', '/tasks/missing', { status: 'done', version: 1 })).status, 404);
});

test('task listing is bounded to the latest 200 owned tasks', async () => {
  let latest;
  for (let index = 0; index < 205; index++) {
    latest = await create(`Task ${index}`, { key: `bounded-${index}` });
  }
  const listing = await request('GET', '/tasks');
  assert.equal(listing.status, 200);
  assert.equal(listing.body.tasks.length, 200);
  assert.deepEqual(listing.body.tasks[0], latest);
  assert.equal(listing.body.tasks.at(-1).title, 'Task 5');
});

test('conditional updates reject stale versions and leave the winning state intact', async () => {
  const task = await create();
  const update = await request('PATCH', `/tasks/${task.id}`, { status: 'done', version: 1 });
  assert.equal(update.status, 200);
  assert.deepEqual(update.body.task, { ...task, status: 'done', version: 2 });
  assert.equal((await request('PATCH', `/tasks/${task.id}`, { status: 'todo', version: 1 })).status, 409);
  assert.deepEqual((await request('GET', '/tasks')).body.tasks, [update.body.task]);
  const replay = await request('POST', '/tasks', { title: 'Read Nest' }, { key: 'create-1' });
  assert.equal(replay.status, 200);
  assert.deepEqual(replay.body.task, task);
});

test('patch accepts only a status and a positive integer version', async () => {
  const task = await create();
  for (const body of [{}, { status: 'done' }, { version: 1 }, { status: 'bad', version: 1 }, { status: 'done', version: 0 }, { status: 'done', version: 1.5 }, { status: 'done', version: '1' }, { status: 'done', version: 1, title: 'forbidden' }, { status: null, version: 1 }]) {
    assert.equal((await request('PATCH', `/tasks/${task.id}`, body)).status, 400);
  }
  assert.deepEqual((await request('GET', '/tasks')).body.tasks, [task]);
});

test('two simultaneous retries create exactly one task', async () => {
  const responses = await Promise.all([1, 2].map(() => request('POST', '/tasks', { title: 'Parallel' }, { key: 'parallel' })));
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 201]);
  assert.equal(responses[0].body.task.id, responses[1].body.task.id);
  assert.equal((await request('GET', '/tasks')).body.tasks.length, 1);
});

test('two simultaneous conditional updates have only one winner', async () => {
  const task = await create();
  const responses = await Promise.all(['done', 'todo'].map(status => request('PATCH', `/tasks/${task.id}`, { status, version: 1 })));
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
  assert.equal((await request('GET', '/tasks')).body.tasks[0].version, 2);
});

test('tasks and idempotency snapshots persist after application close and reopen', async () => {
  const task = await create();
  await app.close();
  app = undefined;
  await openApplication();
  assert.deepEqual((await request('GET', '/tasks')).body.tasks, [task]);
  const replay = await request('POST', '/tasks', { title: 'Read Nest' }, { key: 'create-1' });
  assert.equal(replay.status, 200);
  assert.deepEqual(replay.body.task, task);
});

test('a failed request-key insert rolls back the task and permits a clean retry', async () => {
  const database = new DatabaseSync(databaseFile);
  try {
    database.exec("CREATE TRIGGER reject_request_key BEFORE INSERT ON request_keys BEGIN SELECT RAISE(ABORT, 'test write failure'); END;");
    const failed = await request('POST', '/tasks', { title: 'Atomic' }, { key: 'rollback' });
    assert.equal(failed.status, 500);
    assert.equal(JSON.stringify(failed.body).includes('test write failure'), false);
    assert.deepEqual((await request('GET', '/tasks')).body.tasks, []);
    assert.equal(database.prepare('SELECT COUNT(*) AS n FROM request_keys').get().n, 0);
    database.exec('DROP TRIGGER reject_request_key');
    assert.equal((await request('POST', '/tasks', { title: 'Atomic' }, { key: 'rollback' })).status, 201);
  } finally { database.close(); }
});

test('startup rejects missing or equal teaching tokens instead of guessing an actor', async () => {
  await assert.rejects(createApplication({ DATABASE_FILE: join(directory, 'missing.sqlite') }), /DEMO_TOKEN/);
  await assert.rejects(createApplication({ DEMO_TOKEN_ALICE: 'same', DEMO_TOKEN_BOB: 'same', DATABASE_FILE: join(directory, 'same.sqlite') }), /different|distinct/);
});
