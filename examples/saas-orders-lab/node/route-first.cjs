// First routing exercise only. This does NOT authenticate or issue a token.
const http = require('node:http');
function createRouteServer() {
  return http.createServer(async (req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    const path = new URL(req.url, 'http://localhost').pathname;
    if (req.method !== 'POST' || path !== '/api/v1/auth/login') {
      req.resume();
      return send(404, { message: 'Use POST /api/v1/auth/login' });
    }
    if (!/^application\/json(?:\s*;.*)?$/i.test(req.headers['content-type'] || '')) {
      req.resume();
      return send(415, { message: 'Use application/json' });
    }
    try {
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 4096) return send(413, { message: 'Body exceeds 4 KiB' });
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!body || typeof body.username !== 'string' || !body.username.trim()) {
        return send(422, { message: 'username must be a non-empty string' });
      }
      // Never echo the password. No account/password validation occurs here.
      send(200, { message: '已命中login路由', username: body.username });
    } catch {
      if (!res.headersSent && !res.destroyed) send(422, { message: 'Use a valid JSON body' });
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
