import assert from 'node:assert/strict'
import { createGlobalApp, GlobalSettings, TeachingAccessPolicy } from '../dist/src/global-app.js'
for (const mode of ['module', 'imperative']) {
  const app = await createGlobalApp(mode)
  try {
    await app.listen(0, '127.0.0.1')
    const response = await fetch(`${await app.getUrl()}/global/fail`, {
      headers: { authorization: `Bearer ${app.get(TeachingAccessPolicy).credentialFor('reader')}` },
    })
    const body = await response.json()
    assert.equal(response.status, 500)
    assert.deepEqual(body, { error: 'internal_error', applicationId: app.get(GlobalSettings).id })
    assert.equal(JSON.stringify(body).includes('private_failure_detail'), false)
    console.log(mode, 'DI-aware filter preserved status and hid internals')
  } finally { await app.close() }
}
