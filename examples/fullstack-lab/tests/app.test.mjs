import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'node:http'
import { createApp } from '../src/app.mjs'
import { MemoryRepository } from './memory-repository.mjs'
import { parseTask, searchTasks } from '../src/domain.mjs'

test('任务校验拒绝空标题、过长内容与非法状态', () => {
  assert.throws(() => parseTask({ title: '  ' }), /title/)
  assert.throws(() => parseTask({ title: 'a', body: 'x'.repeat(10001) }), /body/)
  assert.throws(() => parseTask({ title: 'a', status: 'deleted' }), /status/)
  assert.deepEqual(parseTask({ title: ' a ', body: 'note' }), { title: 'a', body: 'note', status: 'todo' })
})

test('关键词检索是可解释的基线，并不冒充语义检索', () => {
  const tasks = [{ id: 'a', title: '事务', body: '提交与回滚' }, { id: 'b', title: '布局', body: 'CSS' }]
  assert.deepEqual(searchTasks(tasks, '事务').map(task => task.id), ['a'])
  assert.deepEqual(searchTasks(tasks, ''), [])
})

async function withApi(run) {
  const repository = new MemoryRepository()
  const server = createServer(createApp({ repository, identities: new Map([['alice-token', 'alice'], ['bob-token', 'bob']]), buildId: 'test-build', log: () => {} }))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}`
  async function request(path, { token = 'alice-token', ...init } = {}) {
    const response = await fetch(`${url}${path}`, { ...init, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers } })
    return { status: response.status, body: await response.json() }
  }
  try { await run(request, repository) } finally { await new Promise(resolve => server.close(resolve)) }
}

test('HTTP纵向切片：鉴权、幂等、归属、版本、异步导出与检索', async () => {
  await withApi(async (request, repository) => {
    assert.equal((await request('/api/tasks', { token: null })).status, 401)
    const malformed = await request('/api/tasks', { method: 'POST', headers: { 'idempotency-key': 'bad-json' }, body: '{' })
    assert.equal(malformed.status, 400)
    assert.equal(malformed.body.error, 'invalid JSON')
    const invalidTitle = await request('/api/tasks', { method: 'POST', headers: { 'idempotency-key': 'bad-title' }, body: JSON.stringify({ title: '' }) })
    assert.equal(invalidTitle.status, 400)
    assert.match(invalidTitle.body.error, /^title/)
    const init = { method: 'POST', headers: { 'idempotency-key': 'create-1' }, body: JSON.stringify({ title: '事务学习', body: '提交与回滚' }) }
    const first = await request('/api/tasks', init)
    assert.equal(first.status, 201)
    const again = await request('/api/tasks', init)
    assert.equal(again.status, 200)
    assert.equal(again.body.task.id, first.body.task.id)
    assert.equal((await request('/api/tasks', { ...init, body: JSON.stringify({ title: '不同输入' }) })).status, 409)
    assert.equal((await request('/api/tasks', { token: 'bob-token' })).body.tasks.length, 0)
    const patch = { method: 'PATCH', body: JSON.stringify({ version: 1, status: 'done' }) }
    assert.equal((await request(`/api/tasks/${first.body.task.id}`, { ...patch, token: 'bob-token' })).status, 404)
    assert.equal((await request(`/api/tasks/${first.body.task.id}`, patch)).body.task.version, 2)
    assert.equal((await request(`/api/tasks/${first.body.task.id}`, patch)).status, 409)
    const queued = await request(`/api/jobs/${first.body.job.id}`)
    assert.equal(queued.body.job.status, 'pending')
    assert.equal((await request(`/api/jobs/${first.body.job.id}`, { token: 'bob-token' })).status, 404)
    await repository.runOne()
    const done = await request(`/api/jobs/${first.body.job.id}`)
    assert.equal(done.body.job.status, 'done')
    assert.match(done.body.job.output, /事务学习/)
    assert.equal((await request('/api/search?q=' + encodeURIComponent('事务'))).body.tasks.length, 1)
    const ready = await request('/api/health/ready', { token: null })
    assert.equal(ready.status, 200)
    assert.equal(ready.body.buildId, 'test-build')
  })
})

test('HTTP边界：体积限制、错误状态及安全响应', async () => {
  await withApi(async request => {
    assert.equal((await request('/api/tasks', { method: 'POST', headers: { 'idempotency-key': 'large' }, body: JSON.stringify({ title: 'x', body: 'x'.repeat(70000) }) })).status, 413)
    assert.equal((await request('/api/missing')).status, 404)
    assert.equal((await request('/api/tasks', { method: 'DELETE' })).status, 405)
  })
})
