import assert from 'node:assert/strict'
import { createGlobalApp, TeachingAccessPolicy } from '../dist/src/global-app.js'
for (const mode of ['module', 'imperative']) {
  const app = await createGlobalApp(mode)
  try {
    await app.listen(0, '127.0.0.1')
    const base = await app.getUrl()
    const policy = app.get(TeachingAccessPolicy)
    assert.equal((await fetch(`${base}/global/health`)).status, 200)
    assert.equal((await fetch(`${base}/global/admin`, { headers: { 'x-role': 'admin' } })).status, 401)
    const request = role => fetch(`${base}/global/admin`, { headers: { authorization: `Bearer ${policy.credentialFor(role)}` } })
    assert.equal((await request('reader')).status, 403)
    assert.equal((await request('admin')).status, 200)
    console.log(mode, 'public / unauthorized / forbidden / allowed paths verified')
  } finally { await app.close() }
}
