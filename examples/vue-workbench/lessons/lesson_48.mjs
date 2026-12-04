import assert from 'node:assert/strict'
const jobs = new Set()
let scheduled = false
let runs = 0
function queue(job) {
  jobs.add(job)
  if (scheduled) return
  scheduled = true
  queueMicrotask(() => { for (const next of jobs) next(); jobs.clear(); scheduled = false })
}
const job = () => runs++
queue(job); queue(job); queue(job)
assert.equal(runs, 0)
await Promise.resolve()
assert.equal(runs, 1)
console.log(runs)
