import assert from 'node:assert/strict'
const source = 'export const apiVersion=1; export function format(value){return "Value: "+value}'
const remote = await import('data:text/javascript,' + encodeURIComponent(source))
function validate(module) { if (module.apiVersion !== 1 || typeof module.format !== 'function') throw new Error('remote_contract_mismatch'); return module }
assert.equal(validate(remote).format(3), 'Value: 3')
assert.throws(() => validate({ apiVersion: 2 }))
console.log('remote interface validated; not a federation runtime')
