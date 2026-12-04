import assert from 'node:assert/strict'
const source = 'export const title = "lazy module"; export const add = (a,b) => a+b'
const url = 'data:text/javascript,' + encodeURIComponent(source)
const first = await import(url)
const second = await import(url)
assert.equal(first.add(2, 3), 5)
assert.equal(first, second)
console.log(first.title)
