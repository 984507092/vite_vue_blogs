import assert from 'node:assert/strict'
const mounted = new WeakSet()
function mount(container, context) {
  if (mounted.has(container)) throw new Error('already_mounted')
  mounted.add(container)
  container.content = 'Hello ' + context.user
  return () => { container.content = ''; mounted.delete(container) }
}
const container = { content: '' }
const unmount = mount(container, { user: 'demo' })
assert.equal(container.content, 'Hello demo')
unmount()
assert.equal(container.content, '')
console.log('mount/unmount contract passed')
