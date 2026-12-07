const { createDomain } = require('../shared/domain.cjs');
const { createApp } = require('./app.cjs');
function main() {
  const domain = createDomain(process.env.ORDERS_DB || '.data/orders.sqlite');
  let server;
  try {
    const app = createApp({ domain, secret: process.env.TOKEN_SECRET, learningLoginPassword: process.env.LEARNING_LOGIN_PASSWORD, logger: record => console.log(JSON.stringify(record)) });
    server = app.listen(Number(process.env.EXPRESS_PORT || 3523), '127.0.0.1', () => console.log('Express login/list API listening on http://127.0.0.1:' + server.address().port));
    server.requestTimeout = 15000; server.headersTimeout = 10000; server.keepAliveTimeout = 5000;
    server.once('error', error => { console.error(error.code || 'SERVER_ERROR'); domain.close(); process.exitCode = 1; });
  } catch (error) { domain.close(); throw error; }
  let stopping = false;
  function stop() {
    if (stopping) return; stopping = true;
    server.close(() => domain.close());
    const deadline = setTimeout(() => server.closeAllConnections(), 5000); deadline.unref();
  }
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
}
if (require.main === module) { try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; } }
module.exports = { main };
