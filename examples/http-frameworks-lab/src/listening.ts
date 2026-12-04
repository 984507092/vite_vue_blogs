import type { Express } from 'express'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { once } from 'node:events'

export async function listenExpress(app: Express, port = 0, host = '127.0.0.1'): Promise<{ server: Server; url: string }> {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new RangeError('invalid_port')
  const server = app.listen(port, host)
  await once(server, 'listening')
  const address = server.address() as AddressInfo
  const hostname = address.address.includes(':') ? `[${address.address}]` : address.address
  return { server, url: `http://${hostname}:${address.port}` }
}

export async function closeExpress(server: Server, graceMs = 1000): Promise<void> {
  if (!Number.isFinite(graceMs) || graceMs < 0 || graceMs > 2_147_483_647) throw new RangeError('invalid_grace_period')
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => { server.closeAllConnections() }, graceMs)
    server.close(error => {
      clearTimeout(timer)
      if (error) reject(error)
      else resolve()
    })
  })
}
