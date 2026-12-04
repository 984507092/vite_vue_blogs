import { pbkdf2 } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const deriveKey = promisify(pbkdf2)

export async function observePool() {
  const started = performance.now()
  const events = []
  const elapsedMs = {}
  function record(label) {
    events.push(label)
    elapsedMs[label] = Math.round((performance.now() - started) * 100) / 100
  }
  const timer = delay(0).then(() => record('timer'))
  const first = deriveKey('fixed-teaching-input', 'fixed-teaching-salt', 180000, 32, 'sha256').then(key => {
    record('crypto-a')
    return key
  })
  const second = deriveKey('fixed-teaching-input', 'fixed-teaching-salt', 180000, 32, 'sha256').then(key => {
    record('crypto-b')
    return key
  })
  const file = readFile(new URL('./pool.mjs', import.meta.url), 'utf8').then(source => {
    record('file')
    return source.length > 0
  })
  const [firstKey, secondKey, fileRead] = await Promise.all([first, second, file, timer])
  return {
    node: process.versions.node,
    libuv: process.versions.uv,
    poolSize: process.env.UV_THREADPOOL_SIZE ?? '4 (Node default)',
    keyLengths: [firstKey.length, secondKey.length],
    keysEqual: firstKey.equals(secondKey),
    fileRead,
    events,
    elapsedMs,
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  console.log(JSON.stringify(await observePool(), null, 2))
}
