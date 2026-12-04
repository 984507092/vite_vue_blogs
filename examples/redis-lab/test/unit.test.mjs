import test from 'node:test'
import assert from 'node:assert/strict'
import { createRedisService, validSegment, positiveInteger } from '../src/redis-service.mjs'
import { createRepository } from '../src/repository.mjs'

test('identifier validation rejects key injection and invalid budgets', () => {
  for (const value of ['', 'tenant:other', '*', '../1', 1, 'a'.repeat(81)]) assert.throws(() => validSegment(value), TypeError)
  for (const value of [0, -1, 1.5, Infinity, '10']) assert.throws(() => positiveInteger(value), TypeError)
  assert.throws(() => createRedisService({}, {}, { prefix: '*' }), TypeError)
})

test('repository distinguishes absent articles and records actual loads', async () => {
  const repository = createRepository()
  assert.equal((await repository.findById('1')).id, '1')
  assert.equal(await repository.findById('missing'), null)
  assert.equal(repository.reads, 2)
})

test('failed cache loading is released so next attempt can recover', async () => {
  let calls = 0
  const client = { get: async () => null, set: async () => 'OK' }
  const repository = { async findById() { calls += 1; if (calls === 1) throw new Error('Temporary repository failure'); return { id: '1' } } }
  const service = createRedisService(client, repository)
  await assert.rejects(service.getArticle('1'), /Temporary/)
  assert.equal((await service.getArticle('1')).data.id, '1')
  assert.equal(calls, 2)
})

test('both cache reads reject malformed states, missing payloads and cross-key data', async () => {
  const malformed = [null, [], { state: 'corrupt', data: { id: '1' } }, { state: 'found' }, { state: 'missing', data: {} }, { state: 'found', data: { id: '2', title: 'wrong', content: 'wrong' } }]
  for (const envelope of malformed) {
    for (const delayed of [false, true]) {
      let reads = 0
      const client = { get: async () => delayed && reads++ === 0 ? null : JSON.stringify(envelope) }
      const repository = { async findById() { throw new Error('Invalid cache must not silently become a database read') } }
      const service = createRedisService(client, repository)
      await assert.rejects(service.getArticle('1'), /Invalid cache envelope/)
    }
  }
})
