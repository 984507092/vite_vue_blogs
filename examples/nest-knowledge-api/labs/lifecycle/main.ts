import { createLab } from './app.js'

const port = Number(process.env.LIFECYCLE_PORT ?? 3534)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('invalid_lifecycle_port')
const app = await createLab()
await app.listen(port, '127.0.0.1')
console.log(`lifecycle lab: ${await app.getUrl()}`)
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().then(() => { process.exitCode = 0 })
  })
}
