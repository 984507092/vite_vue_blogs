import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

test('the exact multi-file course fixture observes an ESM live binding', () => {
  const entry = fileURLToPath(new URL('../lessons/consumer.mjs', import.meta.url))
  const result = spawnSync(process.execPath, [entry], { encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout.trim().replaceAll('\r', ''), '0\n1')
})

test('default expression snapshots differ from default live-binding exports', () => {
  for (const [filename, expected] of [['compare.mjs', '0 1'], ['compare-live.mjs', '1 1']]) {
    const entry = fileURLToPath(new URL('../lessons/' + filename, import.meta.url))
    const result = spawnSync(process.execPath, [entry], { encoding: 'utf8', timeout: 5000 })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout.trim(), expected)
  }
})
