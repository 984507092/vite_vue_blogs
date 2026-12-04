import fastify from 'fastify'
import type { FastifyInstance } from 'fastify'
import { randomUUID } from 'node:crypto'

export function createFastifyApp(): FastifyInstance {
  const app = fastify({ logger: false, bodyLimit: 1024, ajv: { customOptions: { coerceTypes: false, removeAdditional: false } } })
  app.addHook('onRequest', async (_request, reply) => { reply.header('x-lab-trace', randomUUID()) })
  app.get('/health', async () => ({ framework: 'fastify', ok: true }))
  app.post<{ Body: { title: string } }>('/items', {
    schema: {
      body: { type: 'object', additionalProperties: false, required: ['title'], properties: { title: { type: 'string', minLength: 1, maxLength: 80 } } },
      response: { 201: { type: 'object', additionalProperties: false, required: ['id', 'title'], properties: { id: { type: 'integer' }, title: { type: 'string' } } } },
    },
  }, async (request, reply) => {
    const title = request.body.title.trim()
    if (!title) return reply.code(400).send({ error: 'invalid_body' })
    return reply.code(201).send({ id: 1, title, internal: 'not_in_public_schema' })
  })
  app.get('/async-failure', async () => { throw new Error('private_failure_detail') })
  app.setErrorHandler((error, _request, reply) => {
    const candidate = typeof error === 'object' && error !== null && 'statusCode' in error ? error.statusCode : undefined
    const status = candidate === 400 || candidate === 413 ? candidate : 500
    void reply.code(status).send({ error: status === 500 ? 'internal_error' : 'invalid_request' })
  })
  return app
}
