import { randomUUID, createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import pg from 'pg'
import { Problem, renderExport } from './domain.mjs'

function task(row) { return { id: row.id, owner: row.owner, title: row.title, body: row.body, status: row.status, version: row.version } }
function job(row) { return { id: row.id, owner: row.owner, taskId: row.task_id, status: row.status, output: row.output } }

export class PostgresRepository {
  constructor(connectionString, schema) {
    if (schema && !/^lab_[a-f0-9]{16}$/.test(schema)) throw new Error('invalid test schema')
    this.pool = new pg.Pool({ connectionString, max: 5, connectionTimeoutMillis: 3000, idleTimeoutMillis: 10000, statement_timeout: 5000, ...(schema ? { options: `-c search_path=${schema}` } : {}) })
    this.pool.on('error', () => console.error(JSON.stringify({ event: 'db.pool.error' })))
  }
  async ping() { await this.pool.query('SELECT 1') }
  async close() { await this.pool.end() }
  async initialize() { await this.pool.query(await readFile(new URL('../db/001-init.sql', import.meta.url), 'utf8')) }
  async transaction(run) {
    const client = await this.pool.connect()
    let damaged
    try { await client.query('BEGIN ISOLATION LEVEL READ COMMITTED'); const result = await run(client); await client.query('COMMIT'); return result }
    catch (error) {
      try { await client.query('ROLLBACK') } catch (rollbackError) { damaged = rollbackError }
      throw error
    }
    finally { client.release(damaged) }
  }
  async list(owner) {
    const result = await this.pool.query('SELECT * FROM tasks WHERE owner=$1 ORDER BY created_at DESC,id DESC LIMIT 200', [owner])
    return result.rows.map(task)
  }
  async create(owner, key, input) {
    const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex')
    return this.transaction(async client => {
      // 相同 owner/key 的并发 INSERT 会在唯一约束上协调，后续 SELECT 加锁读取已提交结果。
      await client.query('INSERT INTO request_keys(owner,key,payload_hash) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [owner, key, hash])
      const { rows: [record] } = await client.query('SELECT * FROM request_keys WHERE owner=$1 AND key=$2 FOR UPDATE', [owner, key])
      if (record.payload_hash !== hash) throw new Problem(409, 'idempotency key reused with different input')
      if (record.response) return { ...record.response, replayed: true }
      const { rows: [created] } = await client.query('INSERT INTO tasks(id,owner,title,body,status) VALUES($1,$2,$3,$4,$5) RETURNING *', [randomUUID(), owner, input.title, input.body, input.status])
      const { rows: [queued] } = await client.query('INSERT INTO jobs(id,owner,task_id) VALUES($1,$2,$3) RETURNING *', [randomUUID(), owner, created.id])
      const response = { task: task(created), job: job(queued) }
      await client.query('UPDATE request_keys SET response=$3::jsonb WHERE owner=$1 AND key=$2', [owner, key, JSON.stringify(response)])
      return { ...response, replayed: false }
    })
  }
  async update(owner, id, version, status) {
    const { rows } = await this.pool.query('UPDATE tasks SET status=$4,version=version+1 WHERE id=$1 AND owner=$2 AND version=$3 RETURNING *', [id, owner, version, status])
    if (rows.length) return task(rows[0])
    const exists = await this.pool.query('SELECT 1 FROM tasks WHERE id=$1 AND owner=$2', [id, owner])
    throw new Problem(exists.rowCount ? 409 : 404, exists.rowCount ? 'version conflict' : 'task not found')
  }
  async job(owner, id) {
    const { rows } = await this.pool.query('SELECT * FROM jobs WHERE id=$1 AND owner=$2', [id, owner])
    return rows[0] ? job(rows[0]) : null
  }
  async runOne() {
    return this.transaction(async client => {
      const { rows: [queued] } = await client.query("SELECT * FROM jobs WHERE status='pending' ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT 1")
      if (!queued) return false
      const { rows: [source] } = await client.query('SELECT * FROM tasks WHERE id=$1 AND owner=$2', [queued.task_id, queued.owner])
      // 本例任务很短且结果落同一数据库。外部邮件/模型/对象存储不能放进此事务当作原子操作。
      await client.query("UPDATE jobs SET status='done',output=$2 WHERE id=$1", [queued.id, renderExport(task(source))])
      return true
    })
  }
}
