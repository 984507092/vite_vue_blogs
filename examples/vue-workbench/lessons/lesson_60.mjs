import assert from 'node:assert/strict'
const graph = { tokens: [], ui: ['tokens'], app: ['ui'] }
const visiting = new Set(), done = new Set(), order = []
function visit(name) {
  if (!(name in graph)) throw new Error('unknown_package')
  if (visiting.has(name)) throw new Error('dependency_cycle')
  if (done.has(name)) return
  visiting.add(name)
  for (const dependency of graph[name]) visit(dependency)
  visiting.delete(name); done.add(name); order.push(name)
}
visit('app')
assert.deepEqual(order, ['tokens', 'ui', 'app'])
console.log(order)
