import express from 'express'
import type { ErrorRequestHandler, Express } from 'express'
import { randomUUID } from 'node:crypto'

export function createExpressApp(): Express {
  const app = express()
  app.disable('x-powered-by')
  app.use((_request, response, next) => {
    response.locals.trace = randomUUID()
    response.locals.steps = ['trace']
    response.setHeader('x-trace-id', response.locals.trace)
    next()
  })
  app.use(express.json({ limit: 1024 }))
  app.get('/health', (_request, response) => { response.json({ framework: 'express', ok: true }) })
  app.get('/trace', (_request, response) => {
    response.locals.steps.push('route')
    response.json({ trace: response.locals.trace, steps: response.locals.steps })
  })
  app.get('/items/:id', (request, response) => {
    const rawId = request.params.id
    const rawLimit = request.query.limit ?? '10'
    if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId)
      || typeof rawLimit !== 'string' || !/^\d+$/.test(rawLimit)) {
      response.status(400).json({ error: 'invalid_parameters' })
      return
    }
    const id = Number(rawId)
    const limit = Number(rawLimit)
    if (!Number.isSafeInteger(id) || !Number.isInteger(limit) || limit < 1 || limit > 20) {
      response.status(400).json({ error: 'invalid_parameters' })
      return
    }
    response.json({ id, limit })
  })
  app.post('/items', (request, response) => {
    const body: unknown = request.body
    if (!body || typeof body !== 'object' || Array.isArray(body)
      || Object.keys(body).some(key => key !== 'title')
      || !('title' in body) || typeof body.title !== 'string'
      || body.title.trim().length < 1 || body.title.trim().length > 80) {
      response.status(400).json({ error: 'invalid_body' })
      return
    }
    response.status(201).json({ id: 1, title: body.title.trim() })
  })
  app.get('/async-failure', async () => {
    await Promise.resolve()
    throw new Error('private_failure_detail')
  })
  app.get('/callback-failure', (_request, _response, next) => {
    setImmediate(() => { next(new Error('callback_failure')) })
  })
  app.use((_request, response) => { response.status(404).json({ error: 'not_found' }) })
  const errors: ErrorRequestHandler = (error: unknown, _request, response, next) => {
    if (response.headersSent) { next(error); return }
    const candidate = typeof error === 'object' && error !== null && 'status' in error ? error.status : undefined
    const status = candidate === 400 || candidate === 413 ? candidate : 500
    response.status(status).json({ error: status === 500 ? 'internal_error' : status === 413 ? 'body_too_large' : 'invalid_json' })
  }
  app.use(errors)
  return app
}
