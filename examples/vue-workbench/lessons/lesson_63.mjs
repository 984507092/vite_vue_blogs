import assert from 'node:assert/strict'
function validate(fields) {
  const ids = new Set()
  for (const field of fields) {
    if (!['text', 'number', 'select'].includes(field.type) || ids.has(field.id)) return false
    ids.add(field.id)
  }
  return true
}
assert(validate([{ id: 'name', type: 'text' }]))
assert.equal(validate([{ id: 'x', type: 'script' }]), false)
assert.equal(validate([{ id: 'x', type: 'text' }, { id: 'x', type: 'number' }]), false)
console.log('controlled schema only')
