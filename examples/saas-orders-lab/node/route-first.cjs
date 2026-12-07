// First routing exercise only. This does NOT authenticate or issue a token.
const http = require('node:http');
const { createRouter } = require('./http-router.cjs');
function createRouteServer() {
  const router = createRouter();
  const send = (res, status, body) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify(body));
  };
  router.post('/api/v1/auth/login', async (req, res) => {
    if (!/^application\/json(?:\s*;.*)?$/i.test(req.headers['content-type'] || '')) {
      req.resume();
      return send(res, 415, { message: 'Use application/json' });
    }
    try {
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 4096) return send(res, 413, { message: 'Body exceeds 4 KiB' });
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!body || typeof body.username !== 'string' || !body.username.trim()) {
        return send(res, 422, { message: 'username must be a non-empty string' });
      }
      // Never echo the password. No account/password validation occurs here.
      send(res, 200, { message: '已命中login路由', username: body.username });
    } catch {
      if (!res.headersSent && !res.destroyed) send(res, 422, { message: 'Use a valid JSON body' });
    }
  });
  return http.createServer(async (req, res) => {
    try {
      if (!await router.dispatch(req, res)) {
        req.resume();
        send(res, 404, { message: 'Use POST /api/v1/auth/login' });
      }
    } catch {
      if (!res.headersSent && !res.destroyed) send(res, 500, { message: 'Unexpected routing failure' });
    }
  });
}
if (require.main === module) {
  const server = createRouteServer();
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  server.listen(3519, '127.0.0.1', () => console.log('Routing exercise: http://127.0.0.1:3519'));
}
module.exports = { createRouteServer };
