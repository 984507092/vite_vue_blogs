const express = require('express');
const { TextDecoder } = require('node:util');
const { fail } = require('../shared/errors.cjs');
const { verifyBearer, assertPermission } = require('../shared/auth.cjs');
function requireJson(request, response, next) {
  if (!/^application\/json(?:\s*;.*)?$/i.test(request.headers['content-type'] || '')) fail(415, 'MEDIA_TYPE', 'Use application/json');
  if (request.headers['content-encoding'] && request.headers['content-encoding'] !== 'identity') fail(415, 'MEDIA_TYPE', 'Compressed login bodies are not supported');
  next();
}
function createAuthRouter(controller) {
  const router = express.Router({ strict: true, caseSensitive: true });
  const json = express.json({
    limit: '16kb', strict: true, inflate: false,
    verify(request, response, bytes) {
      try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
      catch { fail(422, 'VALIDATION', 'Body must contain valid UTF-8'); }
    }
  });
  // Mounted by app.use('/api/v1/auth', router): only this POST is public.
  router.post('/login', requireJson, json, controller.login);
  return router;
}
function createOrdersRouter({ domain, secret, controller }) {
  const router = express.Router({ strict: true, caseSensitive: true });
  router.get('/', (request, response, next) => {
    request.principal = domain.resolvePrincipal(verifyBearer(request.headers.authorization, secret), request.headers['x-tenant-id']);
    assertPermission(request.principal, 'orders:read');
    next();
  }, controller.list);
  return router;
}
module.exports = { createAuthRouter, createOrdersRouter };
