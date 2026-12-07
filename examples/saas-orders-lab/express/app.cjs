const express = require('express');
const { randomUUID } = require('node:crypto');
const { createLoginService } = require('../shared/login.cjs');
const { AppError, publicError } = require('../shared/errors.cjs');
const { createController } = require('./controller.cjs');
const { createAuthRouter, createOrdersRouter } = require('./router.cjs');
function createApp({ domain, secret, learningLoginPassword, logger = () => {} }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('case sensitive routing', true);
  app.set('strict routing', true);
  const loginService = createLoginService({ domain, secret, learningLoginPassword });
  const controller = createController({ domain, loginService });
  app.use((request, response, next) => {
    const requestId = randomUUID(), started = Date.now();
    response.set({ 'cache-control': 'no-store', 'x-request-id': requestId });
    response.on('finish', () => logger({ requestId, method: request.method, status: response.statusCode, durationMs: Date.now() - started }));
    next();
  });
  const authRouter = createAuthRouter(controller);
  const ordersRouter = createOrdersRouter({ domain, secret, controller });
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/orders', ordersRouter);
  app.use((request, response, next) => { next(new AppError(404, 'NOT_FOUND', 'Route not found')); });
  // Four parameters identify Express error middleware. Express 5 forwards rejected promises here.
  app.use((error, request, response, next) => {
    if (response.headersSent) { next(error); return; }
    let result;
    if (error instanceof AppError) result = publicError(error);
    else if (error.type === 'entity.too.large') result = { status: 413, body: { error: { code: 'BODY_LIMIT', message: 'JSON body exceeds 16 KiB' } } };
    else if (error.type === 'entity.parse.failed' || error.type === 'entity.verify.failed') result = { status: 422, body: { error: { code: 'VALIDATION', message: 'Malformed JSON or encoding' } } };
    else if (error.status === 415) result = { status: 415, body: { error: { code: 'MEDIA_TYPE', message: 'Use uncompressed UTF-8 application/json' } } };
    else result = publicError(error);
    response.status(result.status).json(result.body);
  });
  return app;
}
module.exports = { createApp };
