import { createExpressApp } from './express-app.js'
import { createFastifyApp } from './fastify-app.js'
import { createNestApp } from './nest-app.js'
import { closeExpress, listenExpress } from './listening.js'

const framework = process.env.FRAMEWORK ?? 'express'
const port = Number(process.env.PORT ?? 3545)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('invalid_port')
let close: () => Promise<void>
if (framework === 'express') {
  const { server } = await listenExpress(createExpressApp(), port, '127.0.0.1')
  close = () => closeExpress(server)
} else if (framework === 'fastify') {
  const app = createFastifyApp()
  await app.listen({ port, host: '127.0.0.1' })
  close = () => app.close()
} else if (framework === 'nest-express' || framework === 'nest-fastify') {
  const app = await createNestApp(framework === 'nest-express' ? 'express' : 'fastify')
  try { await app.listen(port, '127.0.0.1') }
  catch (error) { await app.close(); throw error }
  close = () => app.close()
} else { throw new Error('unknown_framework') }
console.log(`${framework}: http://127.0.0.1:${port}`)
let closing = false
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    if (closing) return
    closing = true
    void close().catch(error => { console.error(error); process.exitCode = 1 })
  })
}
