import assert from 'node:assert/strict'
import { createGlobalApp, GlobalSettings, TeachingAccessPolicy, inspectPrivateGlobalProvider } from '../dist/src/global-app.js'
const first = await createGlobalApp()
const second = await createGlobalApp()
try {
  await first.listen(0, '127.0.0.1')
  const base = await first.getUrl()
  const headers = { authorization: `Bearer ${first.get(TeachingAccessPolicy).credentialFor('reader')}` }
  const left = await (await fetch(`${base}/global/identity`, { headers })).json()
  const right = await (await fetch(`${base}/second/identity`, { headers })).json()
  assert.equal(left.data.id, right.data.id)
  assert.notEqual(first.get(GlobalSettings).id, second.get(GlobalSettings).id)
  await assert.rejects(inspectPrivateGlobalProvider(), /PrivateGlobalConsumer|PrivateGlobalDependency/)
  console.log('global exports shared within one app; private and other-app boundaries preserved')
} finally { await first.close(); await second.close() }
