import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomBytes } from 'node:crypto'
import { PostgresRepository } from '../src/postgres.mjs'

const enabled = process.env.RUN_PG_TEST === '1'
test('PostgreSQL真实集成：并发幂等、版本竞争与工作项持久化', { skip: !enabled }, async () => {
  const raw = process.env.TEST_DATABASE_URL
  if (!raw) throw new Error('TEST_DATABASE_URL required')
  const url = new URL(raw)
  assert.ok(['postgres:', 'postgresql:'].includes(url.protocol))
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), 'loopback only')
  assert.equal(url.pathname, '/workspacehub_lab_test', 'dedicated test database only')
  assert.equal(url.search, '', 'URL options are not allowed')
  assert.equal(url.hash, '', 'URL fragments are not allowed')
  const schema = `lab_${randomBytes(8).toString('hex')}`
  const admin = new PostgresRepository(raw)
  let repository
  try {
    await admin.pool.query(`CREATE SCHEMA ${schema}`)
    repository = new PostgresRepository(raw, schema)
    await repository.initialize()
    const input = { title: '并发事务', body: '同一请求只创建一次', status: 'todo' }
    const both = await Promise.all([repository.create('alice', 'same-key', input), repository.create('alice', 'same-key', input)])
    assert.equal(both[0].task.id, both[1].task.id)
    assert.equal((await repository.list('alice')).length, 1)
    assert.equal((await repository.list('bob')).length, 0)
    await assert.rejects(repository.create('alice', 'same-key', { ...input, title: 'changed' }), { status: 409 })
    const id = both[0].task.id
    const writes = await Promise.allSettled([repository.update('alice', id, 1, 'done'), repository.update('alice', id, 1, 'done')])
    assert.equal(writes.filter(write => write.status === 'fulfilled').length, 1)
    assert.equal(writes.filter(write => write.status === 'rejected' && write.reason.status === 409).length, 1)
    await assert.rejects(repository.update('bob', id, 2, 'done'), { status: 404 })
    const work = await Promise.all([repository.runOne(), repository.runOne()])
    assert.equal(work.filter(Boolean).length, 1)
    assert.equal((await repository.job('alice', both[0].job.id)).status, 'done')
    const reconnected = new PostgresRepository(raw, schema)
    try { assert.equal((await reconnected.list('alice')).length, 1) } finally { await reconnected.close() }
  } finally {
    if (repository) await repository.close()
    // schema 严格为本次生成的 lab_ + 16位十六进制标识；不触及其它对象。
    await admin.pool.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`)
    await admin.close()
  }
})
