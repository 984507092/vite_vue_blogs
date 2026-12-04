import assert from 'node:assert/strict'
const edges = { start: 'review', review: 'decision', decision: { yes: 'accepted', no: 'rejected' } }
function execute(approved) {
  let node = 'start'
  const path = []
  for (let step = 0; step < 10; step++) {
    path.push(node)
    if (node === 'accepted' || node === 'rejected') return path
    node = node === 'decision' ? edges.decision[approved ? 'yes' : 'no'] : edges[node]
  }
  throw new Error('budget_exceeded')
}
assert.equal(execute(true).at(-1), 'accepted')
assert.equal(execute(false).at(-1), 'rejected')
console.log(execute(true))
