import { describe, it, expect } from 'vitest'
import { createTaskStore } from '@eng/domain'
describe('workspace shared domain', () => {
  it('validates input, allocates IDs and preserves snapshot isolation', () => {
    const store = createTaskStore([{ id: 7, title: 'seed', done: false }])
    expect(store.add(' new ')).toEqual({ id: 8, title: 'new', done: false })
    const snapshot = store.snapshot()
    snapshot[0].title = 'changed outside'
    expect(store.snapshot()[0].title).toBe('seed')
    expect(store.toggle(7).done).toBe(true)
    expect(() => store.add('')).toThrow('invalid_title')
    expect(() => store.add('x'.repeat(81))).toThrow('invalid_title')
    expect(() => store.add(42)).toThrow('invalid_title')
    expect(() => store.toggle(999)).toThrow('not_found')
  })
  it('rejects malformed initial records without mutating caller data', () => {
    expect(() => createTaskStore(null)).toThrow('invalid_initial')
    expect(() => createTaskStore([{ id: 1, title: 'one', done: false }, { id: 1, title: 'two', done: false }])).toThrow('invalid_initial')
    expect(() => createTaskStore([{ id: 0, title: 'bad', done: false }])).toThrow('invalid_initial')
    expect(() => createTaskStore([{ id: 1, title: 'bad', done: 'yes' }])).toThrow('invalid_initial')
    const input = [{ id: 1, title: 'one', done: false }]
    createTaskStore(input).toggle(1)
    expect(input[0].done).toBe(false)
    const full = createTaskStore([{ id: Number.MAX_SAFE_INTEGER, title: 'last', done: false }])
    expect(() => full.add('overflow')).toThrow('id_overflow')
  })
  it('initializes the explicitly imported registration module', async () => {
    await import('@eng/domain/register')
    expect(globalThis.__ENGINEERING_REGISTRATION__).toBe('domain-register-v1')
    delete globalThis.__ENGINEERING_REGISTRATION__
  })
})
