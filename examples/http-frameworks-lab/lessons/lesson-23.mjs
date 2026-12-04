import assert from 'node:assert/strict'
import { createGlobalApp, GlobalExecutionState, TeachingAccessPolicy } from '../dist/src/global-app.js'
for (const mode of ['module', 'imperative']) {
  const app = await createGlobalApp(mode)
  try {
    await app.listen(0, '127.0.0.1')
    const base = await app.getUrl()
    const headers = { authorization: `Bearer ${app.get(TeachingAccessPolicy).credentialFor('reader')}` }
    const body = await (await fetch(`${base}/global/identity`, { headers })).json()
    assert.equal(body.data.id, body.applicationId)
    await (await fetch(`${base}/global/fail`, { headers })).json()
    const state = app.get(GlobalExecutionState)
    assert.equal(state.interceptorStarted, 2)
    assert.equal(state.interceptorFinished, 2)
    await (await fetch(`${base}/global/identity`)).json()
    assert.equal(state.interceptorStarted, 2)
    console.log(mode, 'success transformation, error finalization, guard-before-interceptor verified')
  } finally { await app.close() }
}
