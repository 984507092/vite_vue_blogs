import assert from 'node:assert/strict'
import { access } from 'node:fs/promises'
const files = ['../src/domain/permissions.ts', '../src/domain/forms.ts', '../src/domain/workflow.ts', '../src/components/DynamicForm.vue', '../tests/model.test.ts', '../tests/components.test.ts']
for (const filename of files) await access(new URL(filename, import.meta.url))
assert.equal(files.length, 6)
console.log('delivery files present; run tests/typecheck/build separately')
