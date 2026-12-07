const Router = require('@koa/router');
const { bodyParser } = require('@koa/bodyparser');
const { fail } = require('../shared/errors.cjs');
const { verifyBearer, assertPermission } = require('../shared/auth.cjs');
async function requireJson(context, next) {
  if (!/^application\/json(?:\s*;.*)?$/i.test(context.get('content-type'))) fail(415, 'MEDIA_TYPE', 'Use application/json');
  const encoding = context.get('content-encoding');
  if (encoding && encoding !== 'identity') fail(415, 'MEDIA_TYPE', 'Compressed login bodies are not supported');
  await next();
}
function createAuthRouter(controller) {
  const router = new Router({ prefix: '/api/v1/auth', strict: true, sensitive: true });
  const json = bodyParser({
    enableTypes: ['json'], jsonLimit: '16kb', jsonStrict: true,
    onError(error, context) {
      if (error.status === 413) fail(413, 'BODY_LIMIT', 'JSON body exceeds 16 KiB');
      if (error.status === 415) fail(415, 'MEDIA_TYPE', 'Use UTF-8 application/json');
      fail(422, 'VALIDATION', 'Malformed JSON');
    }
  });
  router.post('/login', requireJson, json, controller.login);
  return router;
}
function createOrdersRouter({ domain, secret, controller }) {
  const router = new Router({ prefix: '/api/v1/orders', strict: true, sensitive: true });
  router.get('', async (context, next) => {
    context.state.principal = domain.resolvePrincipal(verifyBearer(context.get('authorization'), secret), context.get('x-tenant-id'));
    assertPermission(context.state.principal, 'orders:read');
    await next();
  }, controller.list);
  return router;
}
module.exports = { createAuthRouter, createOrdersRouter };
