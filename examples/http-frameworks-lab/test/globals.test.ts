import assert from 'node:assert/strict'
import test from 'node:test'
import { createGlobalApp, GlobalExecutionState, GlobalSettings, TeachingAccessPolicy, inspectPrivateGlobalProvider } from '../src/global-app.js'

for (const mode of ['module', 'imperative'] as const) {
  test(`${mode}: global Pipe uses injected policy and rejects before the handler`, async () => {
    const app = await createGlobalApp(mode)
    try {
      await app.listen(0, '127.0.0.1')
      const base = await app.getUrl()
      const token = app.get(TeachingAccessPolicy).credentialFor('reader')
      const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' }
      const first = await fetch(`${base}/global/notes`, { method: 'POST', headers, body: JSON.stringify({ title: ' trim ' }) })
      assert.equal(first.status, 201)
      assert.deepEqual((await first.json() as { data: unknown }).data, { title: 'trim' })
      const before = app.get(GlobalExecutionState).handlerCalls
      const invalid = await fetch(`${base}/global/notes`, { method: 'POST', headers, body: JSON.stringify({ title: 'x'.repeat(app.get(GlobalSettings).titleLimit + 1) }) })
      assert.equal(invalid.status, 400)
      assert.equal(app.get(GlobalExecutionState).handlerCalls, before)
    } finally { await app.close() }
  })

  test(`${mode}: global Guard protects by server credentials and metadata`, async () => {
    const app = await createGlobalApp(mode)
    try {
      await app.listen(0, '127.0.0.1')
      const base = await app.getUrl()
      assert.equal((await fetch(`${base}/global/health`)).status, 200)
      assert.equal((await fetch(`${base}/global/admin`, { headers: { 'x-role': 'admin' } })).status, 401)
      const policy = app.get(TeachingAccessPolicy)
      assert.equal((await fetch(`${base}/global/admin`, { headers: { authorization: `Bearer ${policy.credentialFor('reader')}` } })).status, 403)
      assert.equal((await fetch(`${base}/global/admin`, { headers: { authorization: `Bearer ${policy.credentialFor('admin')}` } })).status, 200)
    } finally { await app.close() }
  })

  test(`${mode}: global Filter injects application identity and hides private errors`, async () => {
    const app = await createGlobalApp(mode)
    try {
      await app.listen(0, '127.0.0.1')
      const response = await fetch(`${await app.getUrl()}/global/fail`, { headers: { authorization: `Bearer ${app.get(TeachingAccessPolicy).credentialFor('reader')}` } })
      assert.equal(response.status, 500)
      const body = await response.json() as { error: string; applicationId: string }
      assert.equal(body.error, 'internal_error')
      assert.equal(body.applicationId, app.get(GlobalSettings).id)
      assert.equal(JSON.stringify(body).includes('private_failure_detail'), false)
    } finally { await app.close() }
  })

  test(`${mode}: global Interceptor wraps successful data and finalizes failures`, async () => {
    const app = await createGlobalApp(mode)
    try {
      await app.listen(0, '127.0.0.1')
      const base = await app.getUrl()
      const headers = { authorization: `Bearer ${app.get(TeachingAccessPolicy).credentialFor('reader')}` }
      const response = await fetch(`${base}/global/identity`, { headers })
      const body = await response.json() as { data: { id: string }; applicationId: string }
      assert.equal(body.data.id, app.get(GlobalSettings).id)
      assert.equal(body.applicationId, body.data.id)
      await (await fetch(`${base}/global/fail`, { headers })).json()
      const state = app.get(GlobalExecutionState)
      assert.equal(state.interceptorStarted, 2)
      assert.equal(state.interceptorFinished, 2)
      await (await fetch(`${base}/global/identity`)).json()
      assert.equal(state.interceptorStarted, 2)
    } finally { await app.close() }
  })
}

test('@Global exports are shared across feature modules, scoped to each application', async () => {
  const first = await createGlobalApp()
  const second = await createGlobalApp()
  try {
    await first.listen(0, '127.0.0.1')
    const base = await first.getUrl()
    const headers = { authorization: `Bearer ${first.get(TeachingAccessPolicy).credentialFor('reader')}` }
    const left = await (await fetch(`${base}/global/identity`, { headers })).json() as { data: { id: string } }
    const right = await (await fetch(`${base}/second/identity`, { headers })).json() as { data: { id: string } }
    assert.equal(left.data.id, right.data.id)
    assert.notEqual(first.get(GlobalSettings).id, second.get(GlobalSettings).id)
  } finally { await first.close(); await second.close() }
})

test('@Global does not expose providers omitted from exports', async () => {
  await assert.rejects(inspectPrivateGlobalProvider(), /PrivateGlobalConsumer|PrivateGlobalDependency/)
})
