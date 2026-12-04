import { randomUUID } from 'node:crypto'

export const releaseScript = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`

export const rateScript = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return {count, redis.call('PTTL', KEYS[1])}
`

export const finishScript = `
local previous = redis.call('GET', KEYS[1])
if previous then return {0, previous} end
redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[2])
return {1, ARGV[1]}
`

export function validSegment(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(value)) throw new TypeError('Invalid identifier')
  return value
}

export function positiveInteger(value, maximum = 3600000) {
  if (!Number.isSafeInteger(value) || value <= 0 || value > maximum) throw new TypeError('Invalid positive integer')
  return value
}

function decodeEnvelope(cached, id) {
  const envelope = JSON.parse(cached)
  if (typeof envelope !== 'object' || envelope === null || Array.isArray(envelope)) throw new Error('Invalid cache envelope')
  if (envelope.state === 'missing' && !Object.hasOwn(envelope, 'data')) return { cache: 'negative-hit', data: null }
  const data = envelope.data
  if (envelope.state !== 'found' || typeof data !== 'object' || data === null || Array.isArray(data) || data.id !== id || typeof data.title !== 'string' || typeof data.content !== 'string') throw new Error('Invalid cache envelope')
  return { cache: 'hit', data: { id: data.id, title: data.title, content: data.content } }
}

export function createRedisService(client, repository, options = {}) {
  const prefix = options.prefix ?? 'learning:redis:demo'
  if (!/^[a-zA-Z0-9:_-]{1,120}$/.test(prefix) || !prefix.startsWith('learning:')) throw new TypeError('Use an isolated learning prefix')
  const positiveTtl = positiveInteger(options.positiveTtl ?? 60, 86400)
  const negativeTtl = positiveInteger(options.negativeTtl ?? 5, 86400)
  const pending = new Map()
  const keyFor = (kind, id) => `${prefix}:${kind}:${validSegment(id)}`

  async function getArticle(id) {
    const key = keyFor('article', id)
    const cached = await client.get(key)
    if (cached !== null) return decodeEnvelope(cached, id)
    if (pending.has(key)) return pending.get(key)
    if (pending.size >= 1000) throw new Error('Too many concurrent cache loads')
    const loading = (async () => {
      const secondRead = await client.get(key)
      if (secondRead !== null) return decodeEnvelope(secondRead, id)
      const article = await repository.findById(id)
      const envelope = article === null ? { state: 'missing' } : { state: 'found', data: article }
      await client.set(key, JSON.stringify(envelope), { EX: article === null ? negativeTtl : positiveTtl })
      return { cache: 'miss', data: article }
    })()
    pending.set(key, loading)
    try { return await loading } finally { if (pending.get(key) === loading) pending.delete(key) }
  }

  return {
    prefix,
    getArticle,
    invalidateArticle(id) { return client.del(keyFor('article', id)) },
    async rateCheck(subject, limit = 5, windowMs = 10000) {
      positiveInteger(limit, 100000)
      positiveInteger(windowMs)
      const [count, ttl] = await client.eval(rateScript, { keys: [keyFor('rate', subject)], arguments: [String(windowMs)] })
      return { allowed: count <= limit, count, remaining: Math.max(0, limit - count), retryAfterMs: Math.max(0, ttl) }
    },
    async acquireLock(resource, leaseMs = 5000) {
      positiveInteger(leaseMs)
      const token = randomUUID()
      const result = await client.set(keyFor('lock', resource), token, { NX: true, PX: leaseMs })
      return result === 'OK' ? token : null
    },
    async releaseLock(resource, token) {
      if (typeof token !== 'string' || token.length > 128) throw new TypeError('Invalid lock token')
      return (await client.eval(releaseScript, { keys: [keyFor('lock', resource)], arguments: [token] })) === 1
    },
    async enqueue(taskId) {
      validSegment(taskId)
      return client.xAdd(`${prefix}:tasks`, '*', { taskId, action: 'index' })
    },
    async consume(consumer = 'demo-worker') {
      validSegment(consumer)
      const stream = `${prefix}:tasks`
      try { await client.xGroupCreate(stream, 'workers', '0', { MKSTREAM: true }) }
      catch (error) { if (!error.message.startsWith('BUSYGROUP')) throw error }
      const batches = await client.xReadGroup('workers', consumer, { key: stream, id: '>' }, { COUNT: 1 })
      if (!batches?.length) return null
      const message = batches[0].messages[0]
      const taskId = validSegment(message.message.taskId)
      const result = JSON.stringify({ taskId, status: 'indexed' })
      const [created, stored] = await client.eval(finishScript, { keys: [keyFor('result', taskId)], arguments: [result, '3600'] })
      await client.xAck(stream, 'workers', message.id)
      return { messageId: message.id, duplicate: created === 0, result: JSON.parse(stored) }
    },
    async cleanup() {
      for await (const keys of client.scanIterator({ MATCH: `${prefix}:*`, COUNT: 100 })) {
        if (keys.length) await client.unlink(keys)
      }
    },
  }
}
