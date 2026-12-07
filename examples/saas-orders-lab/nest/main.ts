import { createApplication, createDomain } from './app';
async function main() {
  const domain = createDomain(process.env.ORDERS_DB || '.data/orders.sqlite');
  try {
    const app = await createApplication({ domain, secret: process.env.TOKEN_SECRET || '', learningLoginPassword: process.env.LEARNING_LOGIN_PASSWORD, logger: record => console.log(JSON.stringify(record)) });
    await app.listen(Number(process.env.NEST_PORT || 3521), '127.0.0.1');
    console.log('Nest orders API listening on ' + await app.getUrl());
    let stopping = false;
    const stop = async () => { if (stopping) return; stopping = true; await app.close(); domain.close(); };
    process.once('SIGINT', () => { void stop(); }); process.once('SIGTERM', () => { void stop(); });
  } catch (error) { domain.close(); throw error; }
}
void main().catch(error => { console.error(error.message); process.exitCode = 1; });
