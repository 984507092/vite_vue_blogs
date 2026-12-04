import test from 'node:test'
import assert from 'node:assert/strict'
import { ApiClient, HttpError } from '../dist/client.js'
import { parseArticle, parsePage } from '../dist/domain.js'
import { ArticleRepository } from '../dist/repository.js'
import { EventBus } from '../dist/events.js'
import { createStore } from '../dist/store.js'
import { validateForm } from '../dist/form.js'

test('runtime boundary rejects invalid data instead of trusting a generic assertion', async () => {
  assert.throws(() => parseArticle({ id: '1', title: 'x', status: 'deleted', revision: 1 }), TypeError)
  assert.throws(() => parsePage({ items: [], total: 0, page: 0, pageSize: 10 }, parseArticle), TypeError)
  const client = new ApiClient('https://local.invalid', async () => new Response(JSON.stringify({ id: 1 }), { status: 200 }))
  await assert.rejects(client.article('1'), TypeError)
  const unavailable = new ApiClient('https://local.invalid', async () => new Response('{}', { status: 503 }))
  await assert.rejects(unavailable.article('1'), error => error instanceof HttpError && error.status === 503)
})

test('repository protects revisions, immutable snapshots and bounded pagination', () => {
  const repository = new ArticleRepository()
  const article = repository.create({ title: '  hello  ' })
  article.title = 'mutated'
  assert.equal(repository.get(article.id).title, 'hello')
  assert.equal(repository.update(article.id, 0, { title: 'x' }).error, 'conflict')
  assert.equal(repository.update(article.id, 1, { status: 'published' }).value.revision, 2)
  assert.throws(() => repository.list(0), TypeError)
  assert.equal(repository.list().total, 1)
})

test('deletion requires the current revision and reports an absent entity accurately', () => {
  const repository = new ArticleRepository()
  const article = repository.create({ title: 'Delete with a revision' })
  assert.deepEqual(repository.remove(article.id, 0), { ok: false, error: 'conflict' })
  assert.ok(repository.get(article.id))
  assert.deepEqual(repository.remove(article.id, article.revision), { ok: true, value: null })
  assert.equal(repository.get(article.id), undefined)
  assert.equal(repository.list().total, 0)
  assert.deepEqual(repository.remove(article.id, article.revision), { ok: false, error: 'not-found' })
})

test('event unsubscription and state snapshots prevent accidental shared mutation', () => {
  const events = new EventBus()
  let total = 0
  const off = events.on('count', amount => { total += amount })
  events.emit('count', 2)
  off()
  events.emit('count', 3)
  assert.equal(total, 2)
  const store = createStore({ entries: [] })
  const snapshot = store.getState()
  snapshot.entries.push('outside')
  assert.deepEqual(store.getState().entries, [])
  store.update(previous => ({ entries: [...previous.entries, 'inside'] }))
  assert.deepEqual(store.getState().entries, ['inside'])
})

test('discriminated form validates numbers, text, duplicate fields and unsafe keys', () => {
  const fields = [{ key: 'title', label: '标题', kind: 'text', required: true }, { key: 'age', label: '年龄', kind: 'number', minimum: 0 }]
  assert.equal(validateForm(fields, { title: '  ', age: -1 }).ok, false)
  assert.deepEqual(validateForm(fields, { title: ' hi ', age: 2 }).value, { title: 'hi', age: 2 })
  assert.throws(() => validateForm([...fields, fields[0]], {}), TypeError)
  assert.throws(() => validateForm([{ ...fields[0], key: '__proto__' }], {}), TypeError)
})
