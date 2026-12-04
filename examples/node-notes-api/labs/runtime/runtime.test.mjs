import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { observeEngine } from './engine.mjs'

const executeFile = promisify(execFile)

test('compiled source and same-process code cache preserve JavaScript semantics', () => {
  const result = observeEngine()
  assert.equal(result.compiledValue, 42)
  assert.equal(result.cachedValue, 42)
  assert.equal(result.cacheAccepted, true)
  assert.ok(result.cacheBytes > 0)
  assert.equal(result.numericResult, 5)
  assert.equal(result.stringResult, '41')
  assert.equal(result.warmTotal, 50005000)
})

test('pool experiments run in isolated processes without treating timing as a contract', async () => {
  for (const size of ['1', '4']) {
    const { stdout } = await executeFile(process.execPath, [fileURLToPath(new URL('./pool.mjs', import.meta.url))], {
      env: { ...process.env, UV_THREADPOOL_SIZE: size },
      timeout: 15000,
    })
    const result = JSON.parse(stdout)
    assert.equal(result.poolSize, size)
    assert.deepEqual(result.keyLengths, [32, 32])
    assert.equal(result.keysEqual, true)
    assert.equal(result.fileRead, true)
    assert.deepEqual([...result.events].sort(), ['crypto-a', 'crypto-b', 'file', 'timer'])
    assert.equal(result.events.length, 4)
  }
})
