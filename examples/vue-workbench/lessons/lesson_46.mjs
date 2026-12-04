import assert from 'node:assert/strict'
import { h, isVNode } from 'vue'
const items = [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }]
const tree = h('ul', { class: 'list' }, items.map(item => h('li', { key: item.id }, item.title)))
assert(isVNode(tree))
assert.equal(tree.type, 'ul')
assert.equal(tree.children[0].key, 'a')
assert.notEqual(tree.children[0], tree.children[1])
console.log(tree.type, tree.children.map(child => child.key))
