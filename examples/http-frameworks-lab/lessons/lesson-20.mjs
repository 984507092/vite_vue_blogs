import assert from 'node:assert/strict'
import { createGlobalApp, GlobalExecutionState, GlobalSettings, TeachingAccessPolicy } from '../dist/src/global-app.js'
for (const mode of ['module', 'imperative']) {
  const app = await createGlobalApp(mode)
  try {
    await app.listen(0, '127.0.0.1')
    const base = await app.getUrl()
    const headers = { authorization: `Bearer ${app.get(TeachingAccessPolicy).credentialFor('reader')}`, 'content-type': 'application/json' }
    const send = title => fetch(`${base}/global/notes`, { method: 'POST', headers, body: JSON.stringify({ title }) })
    const valid = await send(' clean ')
    assert.deepEqual((await valid.json()).data, { title: 'clean' })
    const before = app.get(GlobalExecutionState).handlerCalls
    assert.equal((await send('x'.repeat(app.get(GlobalSettings).titleLimit + 1))).status, 400)
    assert.equal(app.get(GlobalExecutionState).handlerCalls, before)
    console.log(mode, 'injected global pipe verified')
  } finally { await app.close() }
}
