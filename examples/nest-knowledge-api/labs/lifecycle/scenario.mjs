import assert from 'node:assert/strict'
import { createLab } from './dist/app.js'

const scenario = process.argv[2] ?? 'request'
if (!['middleware', 'singleton', 'request', 'transient', 'decorator'].includes(scenario)) {
  throw new Error('unknown_scenario')
}

async function observe(middleware) {
  const app = await createLab({ middleware })
  try {
    await app.listen(0, '127.0.0.1')
    const base = await app.getUrl()
    if (scenario === 'middleware' || scenario === 'decorator') {
      const response = await fetch(`${base}/context`, { headers: { 'x-lab-request-id': 'forged' } })
      const body = await response.json()
      assert.equal(response.status, middleware ? 200 : 500)
      if (middleware) {
        assert.equal(body.traceId, response.headers.get('x-lab-request-id'))
        assert.notEqual(body.traceId, 'forged')
        assert.deepEqual(body.events, ['middleware', 'guard', 'handler'])
      } else {
        assert.equal(body.message, 'trace_context_missing')
      }
      return { status: response.status, body }
    }
    const endpoint = scenario === 'singleton' ? 'singleton' : 'scopes'
    const first = await (await fetch(`${base}/${endpoint}`)).json()
    const second = await (await fetch(`${base}/${endpoint}`)).json()
    if (scenario === 'singleton') {
      assert.equal(first.id, second.id)
      assert.equal(second.counts.singleton, 1)
    } else if (scenario === 'request') {
      assert.equal(first.request.left, first.request.right)
      assert.notEqual(first.request.left, second.request.left)
      assert.equal(second.counts.request, 2)
      assert.equal(second.counts.requestController, 2)
    } else {
      assert.notEqual(first.transient.left, first.transient.right)
      assert.equal(first.transient.left, first.transient.repeatedLeft)
      assert.equal(second.counts.transient, 4)
    }
    return { first, second }
  } finally {
    await app.close()
  }
}

console.log(JSON.stringify({ scenario, result: await observe(true) }, null, 2))
if (scenario === 'decorator') console.log(JSON.stringify({ missingPrerequisite: await observe(false) }, null, 2))
