import { createTaskStore } from '@eng/domain'
import type { Task } from '@eng/domain'
const initial: readonly Task[] = [{ id: 1, title: 'types', done: false }]
const store = createTaskStore(initial)
const result: Task = store.add('typed')
void result
