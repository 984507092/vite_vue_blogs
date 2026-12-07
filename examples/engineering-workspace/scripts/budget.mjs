import fs from 'node:fs'
import assert from 'node:assert/strict'
const directory = 'apps/host/dist/assets'
const javascript = fs.readdirSync(directory).filter(name => name.endsWith('.js'))
const sources = javascript.map(name => fs.readFileSync(directory + '/' + name, 'utf8'))
const total = sources.reduce((sum, value) => sum + Buffer.byteLength(value), 0)
assert.ok(total < 700000, `raw JS budget exceeded: ${total}`)
assert.equal(sources.some(source => source.includes('TREE_SHAKING_UNUSED_MARKER_7dbb')), false)
assert.ok(sources.some(source => source.includes('domain-register-v1')))
const manifest = JSON.parse(fs.readFileSync('apps/host/dist/.vite/manifest.json', 'utf8'))
assert.ok(Object.values(manifest).some(value => value.isDynamicEntry))
console.log(JSON.stringify({ rawJavaScriptBytes: total, budgetBytes: 700000, unusedExportRemoved: true, declaredSideEffectPreserved: true, dynamicChunkPresent: true }))
