import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { createClient } from 'redis'
import { createRedisService } from '../src/redis-service.mjs'
import { createRepository } from '../src/repository.mjs'

test('real Redis cache, concurrency, limits, ownership and Stream acknowledgement', async context => {
  const url = new URL(process.env.REDIS_URL ?? 'redis://127.0.0.1:6389')
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), 'Integration test requires a loopback Redis endpoint')
  const client = createClient({ url: url.href, socket: { connectTimeout: 1500, reconnectStrategy: false } })
  client.on('error', () => {})
  await client.connect()
  const repository = createRepository()
  const prefix = 'learning:redis:test:' + randomUUID()
  const service = createRedisService(client, repository, { prefix, positiveTtl: 1, negativeTtl: 1 })
  try {
    await context.test('cold concurrent reads load once, cache hit and negative cache are distinct', async () => {
      const results = await Promise.all(Array.from({ length: 30 }, () => service.getArticle('1')))
      assert.ok(results.every(result => result.data.id === '1'))
      assert.equal(repository.reads, 1)
      assert.equal((await service.getArticle('1')).cache, 'hit')
      assert.equal((await service.getArticle('missing')).data, null)
      assert.equal((await service.getArticle('missing')).cache, 'negative-hit')
      assert.equal(repository.reads, 2)
      await delay(1100)
      await service.getArticle('1')
      assert.equal(repository.reads, 3)
    })
    await context.test('atomic limiter admits exactly the budget under concurrency and expires', async () => {
      const results = await Promise.all(Array.from({ length: 20 }, () => service.rateCheck('alice', 5, 200)))
      assert.equal(results.filter(result => result.allowed).length, 5)
      assert.ok(results.every(result => result.retryAfterMs > 0))
      assert.equal((await service.rateCheck('bob', 5, 200)).allowed, true)
      await delay(250)
      assert.equal((await service.rateCheck('alice', 5, 200)).count, 1)
    })
    await context.test('foreign and expired ownership tokens cannot release a new lock', async () => {
      const first = await service.acquireLock('job', 120)
      assert.ok(first)
      assert.equal(await service.acquireLock('job', 120), null)
      assert.equal(await service.releaseLock('job', 'foreign'), false)
      await delay(170)
      const second = await service.acquireLock('job', 1000)
      assert.ok(second)
      assert.equal(await service.releaseLock('job', first), false)
      assert.equal(await service.releaseLock('job', second), true)
    })
    await context.test('Stream jobs acknowledge only after idempotent result recording', async () => {
      await service.enqueue('task-1')
      const first = await service.consume('worker-a')
      assert.equal(first.duplicate, false)
      await service.enqueue('task-1')
      const second = await service.consume('worker-b')
      assert.equal(second.duplicate, true)
      assert.deepEqual(second.result, first.result)
      assert.equal((await client.xPending(prefix + ':tasks', 'workers')).pending, 0)
      assert.equal(await service.consume('worker-a'), null)
    })
    await context.test('core data structures match course ordering, uniqueness and counting semantics', async () => {
      const list = prefix + ':list'
      await client.sendCommand(['LPUSH', list, 'a', 'b', 'c'])
      assert.deepEqual(await client.sendCommand(['LRANGE', list, '0', '-1']), ['c', 'b', 'a'])
      assert.equal(await client.sendCommand(['RPOP', list]), 'a')
      const set = prefix + ':set'
      assert.equal(await client.sendCommand(['SADD', set, 'a', 'b', 'a']), 2)
      assert.equal(await client.sendCommand(['SCARD', set]), 2)
      const sorted = prefix + ':sorted'
      await client.sendCommand(['ZADD', sorted, '80', 'alice', '95', 'bob', '80', 'carol'])
      assert.deepEqual(await client.sendCommand(['ZRANGE', sorted, '0', '-1']), ['alice', 'carol', 'bob'])
      const bitmap = prefix + ':bits'
      await client.sendCommand(['SETBIT', bitmap, '3', '1'])
      await client.sendCommand(['SETBIT', bitmap, '8', '1'])
      assert.equal(await client.sendCommand(['BITCOUNT', bitmap]), 2)
      const hll = prefix + ':hll'
      await client.sendCommand(['PFADD', hll, 'alice', 'bob', 'alice'])
      assert.equal(await client.sendCommand(['PFCOUNT', hll]), 2)
      const geo = prefix + ':geo'
      await client.sendCommand(['GEOADD', geo, '121.4737', '31.2304', 'shanghai', '120.1551', '30.2741', 'hangzhou'])
      const distance = Number(await client.sendCommand(['GEODIST', geo, 'shanghai', 'hangzhou', 'km']))
      assert.ok(distance > 100 && distance < 300)
    })
    await context.test('SET replacement drops TTL while Hash field mutation retains its key TTL', async () => {
      const string = prefix + ':ttl-string'
      await client.set(string, 'a', { EX: 60 })
      assert.ok(await client.ttl(string) > 0)
      await client.set(string, 'b')
      assert.equal(await client.ttl(string), -1)
      const hash = prefix + ':ttl-hash'
      await client.hSet(hash, 'title', 'a')
      await client.expire(hash, 60)
      await client.hSet(hash, 'title', 'b')
      assert.ok(await client.ttl(hash) > 0)
    })
    await context.test('WATCH detects a real competing write and does not apply stale transaction', async () => {
      const peer = client.duplicate()
      peer.on('error', () => {})
      await peer.connect()
      const key = prefix + ':watch'
      try {
        await client.set(key, 'before')
        await client.watch(key)
        await peer.set(key, 'competing')
        await assert.rejects(client.multi().set(key, 'stale').exec(), /watched|changed|WATCH/i)
        assert.equal(await client.get(key), 'competing')
      } finally { await client.unwatch(); await peer.close() }
    })
  } finally {
    await service.cleanup()
    assert.equal((await client.keys(prefix + ':*')).length, 0)
    await client.close()
  }
})
