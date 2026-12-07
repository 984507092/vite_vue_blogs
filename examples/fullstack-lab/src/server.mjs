import { createServer } from 'node:http'
import { createApp } from './app.mjs'
import { PostgresRepository } from './postgres.mjs'

const { DATABASE_URL, DEMO_TOKEN_ALICE, DEMO_TOKEN_BOB, PORT = '3100', HOST = '127.0.0.1', BUILD_ID = 'development' } = process.env
if (!DATABASE_URL || !DEMO_TOKEN_ALICE || !DEMO_TOKEN_BOB || DEMO_TOKEN_ALICE === DEMO_TOKEN_BOB) throw new Error('Set DATABASE_URL and two distinct DEMO_TOKEN_* values; see README')
const repository = new PostgresRepository(DATABASE_URL)
await repository.ping()
const identities = new Map([[DEMO_TOKEN_ALICE, 'alice'], [DEMO_TOKEN_BOB, 'bob']])
const server = createServer(createApp({ repository, identities, buildId: BUILD_ID }))
server.requestTimeout = 15000
server.headersTimeout = 10000
let stopping = false
let inFlight = Promise.resolve()
const timer = setInterval(() => {
  if (stopping) return
  stopping = true // 防止同一进程的轮询重叠；跨进程靠数据库锁。
  inFlight = repository.runOne().catch(() => console.error(JSON.stringify({ event: 'worker.failed' }))).finally(() => { stopping = false })
}, 1000)
server.listen(Number(PORT), HOST, () => console.log(JSON.stringify({ event: 'server.started', host: HOST, port: Number(PORT), buildId: BUILD_ID })))
let closing = false
async function close() {
  if (closing) return
  closing = true; stopping = true; clearInterval(timer)
  const deadline = setTimeout(() => process.exit(1), 10000)
  await new Promise(resolve => server.close(resolve))
  await inFlight
  await repository.close()
  clearTimeout(deadline)
}
process.on('SIGTERM', close)
process.on('SIGINT', close)
