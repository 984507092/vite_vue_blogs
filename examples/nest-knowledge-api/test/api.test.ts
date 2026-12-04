import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test, { TestContext } from 'node:test';
import { Test } from '@nestjs/testing';
import { createApplication } from '../src/bootstrap.js';
import { ArticlesService } from '../src/articles.js';
import { DatabaseService } from '../src/database.js';
import { loadConfig } from '../src/config.js';

const secret = 'test-only-secret-with-at-least-32-characters';

async function fixture(context: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), 'nest-knowledge-'));
  const databasePath = join(directory, 'knowledge.sqlite');
  const app = await createApplication({ databasePath, jwtSecret: secret, logger: false });
  await app.listen(0, '127.0.0.1');
  const applications = new Set([app]);
  context.after(async () => {
    for (const application of applications) await application.close();
    await rm(directory, { recursive: true, force: true });
  });
  const base = await app.getUrl();
  const call = async (path: string, method = 'GET', body?: unknown, token?: string) => {
    const response = await fetch(base + path, {
      method,
      headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: response.status === 204 ? null : await response.json() };
  };
  const register = async (email: string) => {
    const result = await call('/api/auth/register', 'POST', { email, password: 'correct-horse-1234' });
    assert.equal(result.status, 201);
    return result.body.data.accessToken as string;
  };
  const restart = async () => {
    await app.close();
    applications.delete(app);
    const reopened = await createApplication({ databasePath, jwtSecret: secret, logger: false });
    applications.add(reopened);
    await reopened.listen(0, '127.0.0.1');
    return reopened;
  };
  return { app, call, base, databasePath, register, restart };
}

test('register and login normalize email and never return password hashes', async context => {
  const { call } = await fixture(context);
  const registration = await call('/api/auth/register', 'POST', { email: '  Reader@Example.com  ', password: 'correct-horse-1234' });
  assert.equal(registration.status, 201);
  assert.equal(typeof registration.body.data.accessToken, 'string');
  assert.equal(JSON.stringify(registration.body).includes('password'), false);
  assert.equal((await call('/api/auth/login', 'POST', { email: 'reader@example.com', password: 'correct-horse-1234' })).status, 200);
  assert.equal((await call('/api/auth/login', 'POST', { email: 'reader@example.com', password: 'wrong-password' })).status, 401);
  assert.equal((await call('/api/auth/register', 'POST', { email: 'reader@example.com', password: 'correct-horse-1234' })).status, 409);
});

test('article CRUD persists and creates audit events in the same database', async context => {
  const { app, call, register, databasePath } = await fixture(context);
  const token = await register('author@example.com');
  const created = await call('/api/articles', 'POST', { title: 'Nest 学习', body: '模块与 DI', tags: ['nest'] }, token);
  assert.equal(created.status, 201);
  const identifier = created.body.data.id;
  assert.equal((await call(`/api/articles/${identifier}`, 'GET', undefined, token)).body.data.title, 'Nest 学习');
  assert.equal((await call(`/api/articles/${identifier}`, 'PATCH', { title: '更新标题' }, token)).status, 200);
  const reader = new DatabaseSync(databasePath);
  assert.equal(reader.prepare('SELECT title FROM articles WHERE id = ?').get(identifier)?.title, '更新标题');
  assert.equal(reader.prepare('SELECT COUNT(*) AS total FROM audit_events').get()?.total, 2);
  reader.close();
  assert.equal((await call(`/api/articles/${identifier}`, 'DELETE', undefined, token)).status, 204);
  assert.equal((await call(`/api/articles/${identifier}`, 'GET', undefined, token)).status, 404);
  assert.ok(app.get(DatabaseService));
});

test('another owner cannot read, edit, delete or list an article', async context => {
  const { call, register } = await fixture(context);
  const owner = await register('owner@example.com');
  const stranger = await register('stranger@example.com');
  const identifier = (await call('/api/articles', 'POST', { title: '私有知识' }, owner)).body.data.id;
  for (const method of ['GET', 'PATCH', 'DELETE']) {
    assert.equal((await call(`/api/articles/${identifier}`, method, method === 'PATCH' ? { title: '篡改' } : undefined, stranger)).status, 404);
  }
  assert.equal((await call('/api/articles', 'GET', undefined, stranger)).body.data.total, 0);
});

test('validation rejects unknown owner, empty update and invalid pagination', async context => {
  const { call, register } = await fixture(context);
  const token = await register('validation@example.com');
  assert.equal((await call('/api/articles', 'POST', { title: '测试', ownerId: 'other' }, token)).status, 400);
  assert.equal((await call('/api/articles', 'POST', { title: '  ' }, token)).status, 400);
  const identifier = (await call('/api/articles', 'POST', { title: '测试' }, token)).body.data.id;
  assert.equal((await call(`/api/articles/${identifier}`, 'PATCH', {}, token)).status, 400);
  assert.equal((await call('/api/articles?page=0&limit=101', 'GET', undefined, token)).status, 400);
});

test('search and tag filters have accurate paginated totals', async context => {
  const { call, register } = await fixture(context);
  const token = await register('search@example.com');
  await call('/api/articles', 'POST', { title: 'Nest 模块', tags: ['nest'] }, token);
  await call('/api/articles', 'POST', { title: 'Nest 测试', tags: ['nest'] }, token);
  await call('/api/articles', 'POST', { title: 'Node 流', tags: ['node'] }, token);
  const result = await call('/api/articles?q=Nest&tag=nest&page=2&limit=1', 'GET', undefined, token);
  assert.equal(result.body.data.total, 2);
  assert.equal(result.body.data.items.length, 1);
});

test('missing and tampered tokens are unauthorized; oversized JSON is rejected', async context => {
  const { call, base, register } = await fixture(context);
  assert.equal((await call('/api/articles')).status, 401);
  assert.equal((await call('/api/articles', 'GET', undefined, 'invalid.token.value')).status, 401);
  const token = await register('limit@example.com');
  const response = await fetch(base + '/api/articles', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ title: 'x'.repeat(40000) }) });
  assert.equal(response.status, 413);
});

test('restart keeps users and articles and migration is idempotent', async context => {
  const { call, register, restart } = await fixture(context);
  const token = await register('restart@example.com');
  await call('/api/articles', 'POST', { title: '重启仍在' }, token);
  const reopened = await restart();
  const response = await fetch((await reopened.getUrl()) + '/api/articles', { headers: { authorization: `Bearer ${token}` } });
  assert.equal((await response.json()).data.total, 1);
});

test('transaction rolls back article insertion when audit write fails', async context => {
  const { app, call, register } = await fixture(context);
  const token = await register('rollback@example.com');
  app.get(DatabaseService).connection.exec("CREATE TRIGGER fail_audit BEFORE INSERT ON audit_events BEGIN SELECT RAISE(ABORT, 'audit failed'); END;");
  assert.equal((await call('/api/articles', 'POST', { title: '不能半成功' }, token)).status, 500);
  assert.equal((await call('/api/articles', 'GET', undefined, token)).body.data.total, 0);
});

test('Swagger document exposes bearer auth and DTO fields', async context => {
  const { base } = await fixture(context);
  const response = await fetch(base + '/docs-json');
  const document = await response.json();
  assert.equal(response.status, 200);
  assert.ok(document.components.securitySchemes.bearer);
  assert.ok(document.paths['/api/articles']);
  assert.ok(document.components.schemas.CreateArticleDto.properties.title);
});

test('service uses a real in-memory database through Nest testing module', async () => {
  const connection = new DatabaseSync(':memory:');
  connection.exec('CREATE TABLE articles (id TEXT, owner_id TEXT, title TEXT, body TEXT, tags_json TEXT, created_at TEXT, updated_at TEXT)');
  const module = await Test.createTestingModule({ providers: [ArticlesService, { provide: DatabaseService, useValue: { connection } }] }).compile();
  assert.deepEqual(module.get(ArticlesService).list('owner', { page: 1, limit: 20, q: '', tag: '' }), { items: [], total: 0, page: 1, limit: 20 });
  await module.close();
  connection.close();
});

test('configuration rejects weak secret and invalid port before listen', () => {
  assert.throws(() => loadConfig({ jwtSecret: 'weak' }), /JWT_SECRET/);
  assert.throws(() => loadConfig({ jwtSecret: secret, port: 0 }), /PORT/);
});
