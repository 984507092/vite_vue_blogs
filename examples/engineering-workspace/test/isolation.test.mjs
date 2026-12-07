import { afterEach, expect, it, vi } from 'vitest'
import { createTaskStore } from '@eng/domain'
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })
it('uses a fresh store per test instead of resettable shared module state', () => {
  const first = createTaskStore()
  first.add('only first')
  expect(createTaskStore().snapshot()).toEqual([])
})
it('fake timers advance owned scheduling without real sleeping', async () => {
  vi.useFakeTimers()
  const callback = vi.fn()
  setTimeout(callback, 50)
  await vi.advanceTimersByTimeAsync(49)
  expect(callback).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(callback).toHaveBeenCalledTimes(1)
})
