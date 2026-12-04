import assert from 'node:assert/strict'
import { parse, compileTemplate } from '@vue/compiler-sfc'
const source = '<script setup>const name = "Vue"</script><template><h1>{{ name }}</h1></template>'
const parsed = parse(source)
assert.equal(parsed.errors.length, 0)
const result = compileTemplate({ source: parsed.descriptor.template.content, filename: 'Lesson.vue', id: 'lesson' })
assert.equal(result.errors.length, 0)
assert(result.code.includes('render'))
console.log('SFC parsed and template compiled')
