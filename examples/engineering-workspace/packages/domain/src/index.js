import { parseFrameMessage } from '@eng/contracts'

function parseTitle(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 80) throw new TypeError('invalid_title')
  return value.trim()
}

export function createTaskStore(initial = []) {
  if (!Array.isArray(initial)) throw new TypeError('invalid_initial')
  const seen = new Set()
  const tasks = initial.map(item => {
    if (!item || !Number.isSafeInteger(item.id) || item.id < 1 || seen.has(item.id) || typeof item.done !== 'boolean') throw new TypeError('invalid_initial')
    seen.add(item.id)
    return { id: item.id, title: parseTitle(item.title), done: item.done }
  })
  let cursor = tasks.reduce((maximum, item) => Math.max(maximum, item.id), 0)
  return {
    add(value) {
      const title = parseTitle(value)
      if (!Number.isSafeInteger(cursor + 1)) throw new RangeError('id_overflow')
      const task = { id: ++cursor, title, done: false }
      tasks.push(task)
      return { ...task }
    },
    toggle(id) {
      const item = tasks.find(task => task.id === id)
      if (!item) throw new Error('not_found')
      item.done = !item.done
      return { ...item }
    },
    snapshot() { return tasks.map(task => ({ ...task })) },
  }
}

export function acceptFrameMessage(event, expectedOrigin, expectedSource) {
  if (event.origin !== expectedOrigin || event.source !== expectedSource) throw new Error('untrusted_message')
  return parseFrameMessage(event.data)
}
export const unusedLargeMarker = 'TREE_SHAKING_UNUSED_MARKER_7dbb'
