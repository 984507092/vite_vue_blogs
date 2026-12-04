import { Script } from 'node:vm'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export function observeEngine() {
  const source = 'globalThis.answer = 6 * 7'
  const script = new Script(source, { filename: 'engine-input.js' })
  const compiledValue = script.runInNewContext(Object.create(null))
  const cachedData = script.createCachedData()
  const cachedScript = new Script(source, { cachedData, filename: 'engine-input.js' })
  const cachedValue = cachedScript.runInNewContext(Object.create(null))
  function increment(value) {
    return value + 1
  }
  let warmTotal = 0
  for (let index = 0; index < 10000; index += 1) warmTotal += increment(index)
  return {
    node: process.versions.node,
    v8: process.versions.v8,
    compiledValue,
    cachedValue,
    cacheAccepted: !cachedScript.cachedDataRejected,
    cacheBytes: cachedData.length,
    warmTotal,
    numericResult: increment(4),
    stringResult: increment('4'),
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  console.log(JSON.stringify(observeEngine(), null, 2))
}
