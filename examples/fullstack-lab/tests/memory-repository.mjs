// 仅用于 HTTP 合约测试。它不能验证 SQL、锁、数据库事务或跨进程一致性。
import { randomUUID } from 'node:crypto'
import { Problem, renderExport } from '../src/domain.mjs'
export class MemoryRepository {
  tasks = new Map()
  jobs = new Map()
  keys = new Map()
  async ping() {}
  async list(owner) { return [...this.tasks.values()].filter(task => task.owner === owner) }
  async create(owner, key, input) {
    const identity = `${owner}:${key}`
    const prior = this.keys.get(identity)
    if (prior) {
      if (prior.input !== JSON.stringify(input)) throw new Problem(409, 'idempotency key reused with different input')
      return { task: { ...prior.task }, job: { ...prior.job }, replayed: true }
    }
    const task = { id: randomUUID(), owner, ...input, version: 1 }
    const job = { id: randomUUID(), owner, taskId: task.id, status: 'pending', output: null }
    this.tasks.set(task.id, task); this.jobs.set(job.id, job)
    this.keys.set(identity, { input: JSON.stringify(input), task: { ...task }, job: { ...job } })
    return { task, job, replayed: false }
  }
  async update(owner, id, version, status) {
    const task = this.tasks.get(id)
    if (!task || task.owner !== owner) throw new Problem(404, 'task not found')
    if (task.version !== version) throw new Problem(409, 'version conflict')
    const next = { ...task, status, version: version + 1 }
    this.tasks.set(id, next)
    return next
  }
  async job(owner, id) { const job = this.jobs.get(id); return job?.owner === owner ? job : null }
  async runOne() {
    const job = [...this.jobs.values()].find(job => job.status === 'pending')
    if (!job) return false
    job.output = renderExport(this.tasks.get(job.taskId)); job.status = 'done'
    return true
  }
}
