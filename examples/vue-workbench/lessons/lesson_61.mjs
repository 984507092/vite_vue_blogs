import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
assert.equal(manifest.dependencies.vue, '3.5.47')
assert(manifest.scripts.typecheck.includes('vue-tsc'))
assert(manifest.scripts.test.includes('maxWorkers=1'))
console.log(manifest.name, manifest.dependencies)
