import assert from 'node:assert/strict'
import { isReadonly, reactive, readonly } from 'vue'
const source = reactive({ count: 0 })
const view = readonly(source)
function increment() { source.count += 1 }
assert.equal(isReadonly(view), true)
increment()
assert.equal(view.count, 1)
console.log({ readonly: isReadonly(view), count: view.count })
