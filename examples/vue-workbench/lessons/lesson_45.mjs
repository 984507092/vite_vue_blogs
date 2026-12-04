import assert from 'node:assert/strict'
let active
const effects = new Set()
const raw = { count: 1 }
const state = new Proxy(raw, { get(target, key, receiver) { if (active) effects.add(active); return Reflect.get(target, key, receiver) }, set(target, key, value, receiver) { const old = target[key]; const ok = Reflect.set(target, key, value, receiver); if (ok && !Object.is(old, value)) for (const effect of new Set(effects)) effect(); return ok } })
let rendered
function run() { active = run; rendered = state.count * 2; active = undefined }
run()
state.count = 3
assert.equal(rendered, 6)
console.log(rendered)
