const http = require('node:http');
const { randomUUID } = require('node:crypto');
const { createDomain } = require('../shared/domain.cjs');
const { verifyBearer, assertPermission, secretValue } = require('../shared/auth.cjs');
const { fail, publicError } = require('../shared/errors.cjs');
const { commandInput } = require('../shared/validation.cjs');
const { readJson, BODY_LIMIT } = require('../shared/body.cjs');
const { createLoginService } = require('../shared/login.cjs');
function createServer({ domain, secret, learningLoginPassword, logger = () => {} }) {
  secretValue(secret);
  const loginService = createLoginService({ domain, secret, learningLoginPassword });
  const routes = [
    { method: 'GET', path: /^\/api\/v1\/orders$/, permission: 'orders:read', run: (p, match, url) => domain.list(p, Object.fromEntries(url.searchParams)) },
    { method: 'POST', path: /^\/api\/v1\/orders$/, permission: 'orders:create', body: true, creation: true, run: (p, match, url, body, req) => domain.createWithOutcome(p, body, req.headers['idempotency-key']) },
    { method: 'GET', path: /^\/api\/v1\/orders\/([a-zA-Z0-9_-]{1,128})$/, permission: 'orders:read', run: (p, match) => domain.get(p, match[1]) },
    ...['cancel', 'ship', 'receive'].map(action => ({ method: 'POST', path: new RegExp('^/api/v1/orders/([a-zA-Z0-9_-]{1,128})/' + action + '$'), permission: 'orders:' + action, body: true, run: (p, match, url, body) => domain.command(p, match[1], action, commandInput(body)) }))
  ];
  const server = http.createServer(async (request, response) => {
    const requestId = randomUUID(), started = Date.now();
    let status = 500;
    function send(code, body) {
      status = code;
      response.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-request-id': requestId });
      response.end(JSON.stringify(body));
    }
    try {
      const url = new URL(request.url, 'http://localhost');
      if (request.method === 'GET' && url.pathname === '/health') { send(200, { data: { status: 'ok', implementation: 'node' } }); return; }
      // Exact public exception: login verifies its own username/password.
      if (request.method === 'POST' && url.pathname === '/api/v1/auth/login') {
        const body = await readJson(request);
        const data = await loginService.login(body, request.socket.remoteAddress);
        send(200, { data }); return;
      }
      const principal = domain.resolvePrincipal(verifyBearer(request.headers.authorization, secret), request.headers['x-tenant-id']);
      let matched;
      for (const route of routes) { const match = url.pathname.match(route.path); if (route.method === request.method && match) { matched = { route, match }; break; } }
      if (!matched) fail(404, 'NOT_FOUND', 'Route not found');
      const { route, match } = matched;
      assertPermission(principal, route.permission);
      const body = route.body ? await readJson(request) : undefined;
      const result = route.run(principal, match, url, body, request);
      if (route.creation) send(result.replayed ? 200 : 201, { data: result.order });
      else send(200, { data: result });
    } catch (error) { if (!response.destroyed && !response.headersSent) { const result = publicError(error); send(result.status, result.body); } }
    finally { logger({ requestId, method: request.method, status, durationMs: Date.now() - started }); }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  server.keepAliveTimeout = 5000;
  return server;
}
if (require.main === module) {
  const secret = secretValue(process.env.TOKEN_SECRET);
  const domain = createDomain(process.env.ORDERS_DB || '.data/orders.sqlite');
  const server = createServer({ domain, secret, learningLoginPassword: process.env.LEARNING_LOGIN_PASSWORD, logger: record => console.log(JSON.stringify(record)) });
  server.listen(Number(process.env.NODE_PORT || 3520), '127.0.0.1', () => console.log('Node orders API listening on http://127.0.0.1:' + server.address().port));
  let stopping = false;
  function stop() { if (stopping) return; stopping = true; server.close(() => { domain.close(); process.exitCode = 0; }); const deadline = setTimeout(() => { server.closeAllConnections(); }, 5000); deadline.unref(); }
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}
module.exports = { createServer, BODY_LIMIT };
