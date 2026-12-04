import path from 'node:path'
import { createApp, initializeData } from './app.mjs'

const port = Number(process.env.PORT ?? 3523)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer from 1 to 65535')
const dataDirectory = path.resolve(process.env.DATA_DIRECTORY ?? './data')
await initializeData(dataDirectory)
const app = createApp({ dataDirectory, version: process.env.APP_VERSION ?? 'local' })
app.server.listen(port, process.env.HOST ?? '127.0.0.1', () => console.log(JSON.stringify({ event: 'server.started', port, version: process.env.APP_VERSION ?? 'local' })))
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  app.markUnready()
  app.server.close(() => { process.exitCode = 0 })
  setTimeout(() => process.exit(1), 6000).unref()
})
