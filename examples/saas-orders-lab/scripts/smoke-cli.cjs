const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { randomBytes } = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
function run(script, args, cwd, env) {
  const result = spawnSync(process.execPath, [path.join(root, script), ...args], { cwd, env, encoding: 'utf8', timeout: 15000 });
  if (result.error || result.status !== 0) throw new Error(result.error?.message || result.stderr || result.stdout);
  return result.stdout.trim();
}
async function check(implementation) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'saas-cli-'));
  const env = { ...process.env, TOKEN_SECRET: randomBytes(32).toString('hex'), LEARNING_LOGIN_PASSWORD: randomBytes(24).toString('hex'), ORDERS_DB: path.join(directory, 'orders.sqlite'), NODE_PORT: '0', NEST_PORT: '0' };
  let child;
  try {
    run('scripts/init-env.cjs', [], directory, env);
    assert.match(fs.readFileSync(path.join(directory, '.env'), 'utf8'), /^TOKEN_SECRET=[a-f0-9]{64}\n/);
    const duplicateSetup = spawnSync(process.execPath, [path.join(root, 'scripts/init-env.cjs')], { cwd: directory, env, encoding: 'utf8' });
    assert.equal(duplicateSetup.status, 1);
    const entry = implementation === 'node' ? 'node/server.cjs' : 'dist/main.js';
    child = spawn(process.execPath, [path.join(root, entry)], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
    const base = await new Promise((resolve, reject) => {
      const deadline = setTimeout(() => reject(new Error('Server startup timeout')), 15000);
      let stdout = '', stderr = '';
      child.stdout.on('data', chunk => { stdout += chunk.toString(); const match = stdout.match(/listening on (http:\/\/127\.0\.0\.1:\d+)/); if (match) { clearTimeout(deadline); resolve(match[1]); } });
      child.stderr.on('data', chunk => { stderr += chunk.toString(); });
      child.once('error', error => { clearTimeout(deadline); reject(error); });
      child.once('exit', code => { clearTimeout(deadline); reject(new Error('Startup exited ' + code + ': ' + stderr)); });
    });
    const client = run('scripts/login-client.mjs', [], directory, { ...env, DEMO_URL: base });
    assert.match(client, /Login: 200 Bearer 600 buyer-a/); assert.match(client, /Orders: 200 total 0/);
    const demo = run('scripts/demo.cjs', [], root, { ...env, DEMO_URL: base });
    assert.match(demo, /completed version 4/);
    const token = run('scripts/token.cjs', ['buyer-a'], root, env);
    const headers = { authorization: 'Bearer ' + token, 'x-tenant-id': 'tenant-a', 'content-type': 'application/json', 'idempotency-key': 'cli-pay' };
    const response = await fetch(base + '/api/v1/orders', { method: 'POST', headers, body: JSON.stringify({ items: [{ skuId: 'sku-1', quantity: 1 }] }) });
    assert.equal(response.status, 201); const original = (await response.json()).data;
    const paymentArgs = ['tenant-a', original.id, 'cli-payment', 'cli-event', '1990'];
    const paid = JSON.parse(run('scripts/pay-fixture.cjs', paymentArgs, root, env)).data;
    assert.equal(paid.status, 'paid'); assert.equal(paid.version, 2);
    assert.equal(JSON.parse(run('scripts/pay-fixture.cjs', paymentArgs, root, env)).data.version, 2);
    const replay = await fetch(base + '/api/v1/orders', { method: 'POST', headers, body: JSON.stringify({ items: [{ skuId: 'sku-1', quantity: 1 }] }) });
    assert.equal(replay.status, 200); assert.deepEqual((await replay.json()).data, original);
    console.log(implementation + ': process startup, password login client → protected orders, demo completed, token/payment CLIs, duplicate payment and original snapshot replay passed');
  } finally {
    if (child && child.exitCode === null) { const closed = new Promise(resolve => child.once('exit', resolve)); child.kill(); await closed; }
    fs.rmSync(directory, { recursive: true, force: true });
  }
}
async function main() { for (const implementation of ['node', 'nest']) await check(implementation); }
void main().catch(error => { console.error(error); process.exitCode = 1; });
