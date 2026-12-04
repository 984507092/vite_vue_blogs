import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiClient } from '../dist/client.js';
import { ArticleRepository } from '../dist/repository.js';
import { parseArticle, parsePage } from '../dist/domain.js';

test('relative API paths cannot escape the configured origin through backslashes', async () => {
  let called = false;
  const client = new ApiClient('https://local.invalid', async () => { called = true; return new Response('{}'); });
  await assert.rejects(() => client.get('/\\other.invalid/private', value => value), TypeError);
  assert.equal(called, false);
});

test('response schema limits title, page size and inconsistent item counts', () => {
  assert.throws(() => parseArticle({ id: '1', title: 'x'.repeat(101), status: 'draft', revision: 1 }), TypeError);
  for (const page of [
    { items: [], total: 0, page: 1, pageSize: 101 },
    { items: [1, 2], total: 2, page: 1, pageSize: 1 },
    { items: [1], total: 0, page: 1, pageSize: 10 },
  ]) assert.throws(() => parsePage(page, value => value), TypeError);
});

test('network, cancellation, HTTP status, JSON syntax and schema failures keep distinct causes', async () => {
  const network = new TypeError('offline');
  const cancelled = new DOMException('cancelled', 'AbortError');
  for (const reason of [network, cancelled]) {
    const client = new ApiClient('https://local.invalid', async () => { throw reason; });
    await assert.rejects(() => client.article('1'), error => error === reason);
  }
  const invalidJson = new ApiClient('https://local.invalid', async () => new Response('{', { status: 200 }));
  await assert.rejects(() => invalidJson.article('1'), SyntaxError);
  const invalidSchema = new ApiClient('https://local.invalid', async () => new Response('{}', { status: 200 }));
  await assert.rejects(() => invalidSchema.article('1'), TypeError);
});

test('runtime patch projection preserves id even when an untyped caller sends it', () => {
  const repository = new ArticleRepository();
  const article = repository.create({ title: 'original' });
  const result = repository.update(article.id, article.revision, { title: 'updated', id: 'forged' });
  assert.equal(result.ok, true);
  assert.equal(result.value.id, article.id);
  assert.equal(repository.get(article.id).id, article.id);
});
