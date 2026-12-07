const http = require('node:http');
const { createDomain } = require('../shared/domain.cjs');
const { createLoginService } = require('../shared/login.cjs');
const { readJson } = require('../shared/body.cjs');
const { publicError } = require('../shared/errors.cjs');
const { createRouter } = require('./http-router.cjs');
const { verifyBearer } = require('../shared/auth.cjs');
function createLoginServer(options) {
  const service = createLoginService(options);
  const router = createRouter();
  function send(response, status, body) {
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    response.end(JSON.stringify(body));
  }
  const authController = {
    async login(request, response) {
      const body = await readJson(request);
      const data = await service.login(body, request.socket.remoteAddress);
      send(response, 200, { data });
    },
  };
  const ordersController = {
    list(request, response) {
      const subject = verifyBearer(request.headers.authorization, options.secret);
      const principal = options.domain.resolvePrincipal(subject, request.headers['x-tenant-id']);
      const query = Object.fromEntries(new URL(request.url, 'http://localhost').searchParams);
      send(response, 200, { data: options.domain.list(principal, query) });
    },
  };
  router.post('/api/v1/auth/login', authController.login);
  router.get('/api/v1/orders', ordersController.list);
  const server = http.createServer(async (request, response) => {
    try {
      if (!await router.dispatch(request, response)) {
        request.resume();
        send(response, 404, { error: { code: 'NOT_FOUND', message: 'Route not found' } });
      }
    } catch (error) {
      if (!response.headersSent && !response.destroyed) { const result = publicError(error); send(response, result.status, result.body); }
    }
  });
  server.requestTimeout = 15000; server.headersTimeout = 10000;
  return server;
}
if (require.main === module) {
  const domain = createDomain(process.env.ORDERS_DB || '.data/orders.sqlite');
  const server = createLoginServer({ domain, secret: process.env.TOKEN_SECRET, learningLoginPassword: process.env.LEARNING_LOGIN_PASSWORD });
  server.listen(Number(process.env.NODE_PORT || 3520), '127.0.0.1', () => console.log('Minimal login listening on http://127.0.0.1:' + server.address().port));
  let stopping = false;
  function stop() { if (stopping) return; stopping = true; server.close(() => domain.close()); }
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
}
module.exports = { createLoginServer };
