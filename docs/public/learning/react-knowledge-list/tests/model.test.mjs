import test from 'node:test'
import assert from 'node:assert/strict'
import { addItem, deleteItem, parseItems, selectItems, toggleItem } from '../src/model.ts'

const first = { id: 'jsx', title: '学习 JSX', topic: 'React', done: false, createdAt: 1 }
const second = { id: 'typing', title: '类型注解', topic: 'TypeScript', done: true, createdAt: 2 }

test('添加保持旧数组不变，相同标题仍按 ID 区分', () => {
  const previous = Object.freeze([Object.freeze({ ...first })])
  const next = addItem(previous, { ...first, id: 'another' })
  assert.equal(previous.length, 1)
  assert.equal(next.length, 2)
  assert.notEqual(next, previous)
  assert.throws(() => addItem(next, { ...first }))
})

test('完成切换只更新指定条目，删除不影响其他条目', () => {
  const previous = [Object.freeze({ ...first }), Object.freeze({ ...second })]
  const next = toggleItem(previous, first.id)
  assert.equal(next[0].done, true)
  assert.equal(previous[0].done, false)
  assert.equal(next[1], previous[1])
  assert.deepEqual(deleteItem(next, first.id), [second])
})

test('搜索与状态同时生效，忽略大小写和两端空格', () => {
  const items = [first, second]
  assert.deepEqual(selectItems(items, ' react ', 'todo'), [first])
  assert.deepEqual(selectItems(items, 'typescript', 'done'), [second])
  assert.deepEqual(selectItems(items, 'React', 'done'), [])
  assert.deepEqual(selectItems([], '', 'all'), [])
})

test('保存格式往返保留中文、ID和完成状态', () => {
  assert.deepEqual(parseItems(JSON.stringify([first, second])), [first, second])
})

test('损坏、错误字段和重复 ID 不能进入状态', () => {
  assert.throws(() => parseItems('{bad json'))
  assert.throws(() => parseItems('{}'))
  assert.throws(() => parseItems(JSON.stringify([{ ...first, done: 'false' }])))
  assert.throws(() => parseItems(JSON.stringify([{ ...first, title: ' ' }])))
  assert.throws(() => parseItems(JSON.stringify([first, first])))
})
