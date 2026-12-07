const Koa = require('koa');
const { randomUUID } = require('node:crypto');
const { createLoginService } = require('../shared/login.cjs');
const { AppError, publicError } = require('../shared/errors.cjs');
const { createController } = require('./controller.cjs');
const { createAuthRouter, createOrdersRouter } = require('./router.cjs');
function createApp({ domain, secret, learningLoginPassword, logger = () => {} }) {
  const app = new Koa();
  const loginService = createLoginService({ domain, secret, learningLoginPassword });
  const controller = createController({ domain, loginService });
  // Outermost boundary runs again after allowedMethods has determined 405/Allow.
  app.use(async (context, next) => {
    const requestId = randomUUID(), started = Date.now();
    context.set({ 'cache-control': 'no-store', 'x-request-id': requestId });
    try {
      await next();
      if (context.status === 404) throw new AppError(404, 'NOT_FOUND', 'Route not found');
      if (context.status === 405 || context.status === 501) context.body = { error: { code: 'METHOD_NOT_ALLOWED', message: 'Method is not registered for this route' } };
    } catch (error) {
      const result = publicError(error);
      context.status = result.status; context.body = result.body;
    } finally { logger({ requestId, method: context.method, status: context.status, durationMs: Date.now() - started }); }
  });
  const authRouter = createAuthRouter(controller);
  const ordersRouter = createOrdersRouter({ domain, secret, controller });
  app.use(authRouter.routes());
  app.use(authRouter.allowedMethods());
  app.use(ordersRouter.routes());
  app.use(ordersRouter.allowedMethods());
  // Do not put a throwing terminal 404 before allowedMethods can return.
  return app;
}
module.exports = { createApp };
