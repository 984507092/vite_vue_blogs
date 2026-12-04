import { once } from 'node:events'
import { createExpressApp } from '../dist/src/express-app.js'
import { createFastifyApp } from '../dist/src/fastify-app.js'
import { createNestApp } from '../dist/src/nest-app.js'

export async function withExpress(run) {
  const server = createExpressApp().listen(0, '127.0.0.1')
  await once(server, 'listening')
  try { await run(`http://127.0.0.1:${server.address().port}`) }
  finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())) }
}

export async function withFastify(run) {
  const app = createFastifyApp()
  try {
    await app.listen({ port: 0, host: '127.0.0.1' })
    await run(`http://127.0.0.1:${app.server.address().port}`)
  } finally { await app.close() }
}

export async function withNest(adapter, run) {
  const app = await createNestApp(adapter)
  try {
    await app.listen(0, '127.0.0.1')
    await run(await app.getUrl(), app)
  } finally { await app.close() }
}
