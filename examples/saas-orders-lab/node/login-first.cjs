const http = require('node:http');
const { createDomain } = require('../shared/domain.cjs');
const { createLoginService } = require('../shared/login.cjs');
const { readJson } = require('../shared/body.cjs');
const { publicError } = require('../shared/errors.cjs');
function createLoginServer(options) {
  const service = createLoginService(options);
  const server = http.createServer(async (request, response) => {
    function send(status, body) {
      response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      response.end(JSON.stringify(body));
    }
    try {
      const url = new URL(request.url, 'http://localhost');
      if (request.method !== 'POST' || url.pathname !== '/api/v1/auth/login') {
        send(404, { error: { code: 'NOT_FOUND', message: 'Use POST /api/v1/auth/login' } }); return;
      }
      const body = await readJson(request);
      const data = await service.login(body, request.socket.remoteAddress);
      send(200, { data });
    } catch (error) { const result = publicError(error); send(result.status, result.body); }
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
