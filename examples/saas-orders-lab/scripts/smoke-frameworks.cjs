const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
async function check(framework) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'saas-framework-'));
  const secret = randomBytes(32).toString('hex'), password = randomBytes(24).toString('hex');
  const env = { ...process.env, TOKEN_SECRET: secret, LEARNING_LOGIN_PASSWORD: password, ORDERS_DB: path.join(directory, 'orders.sqlite'), EXPRESS_PORT: '0', KOA_PORT: '0' };
  fs.writeFileSync(path.join(directory, '.env'), 'TOKEN_SECRET=' + secret + '\nLEARNING_LOGIN_PASSWORD=' + password + '\n', { mode: 0o600 });
  let child;
  try {
    child = spawn(process.execPath, ['--env-file=.env', path.join(root, framework, 'server.cjs')], { cwd: directory, env, stdio: ['ignore', 'pipe', 'pipe'] });
    const base = await new Promise((resolve, reject) => {
      const deadline = setTimeout(() => reject(new Error('Framework startup timeout')), 15000);
      let stdout = '', stderr = '';
      child.stdout.on('data', chunk => { stdout += chunk.toString(); const match = stdout.match(/listening on (http:\/\/127\.0\.0\.1:\d+)/); if (match) { clearTimeout(deadline); resolve(match[1]); } });
      child.stderr.on('data', chunk => { stderr += chunk.toString(); });
      child.once('error', error => { clearTimeout(deadline); reject(error); });
      child.once('exit', code => { clearTimeout(deadline); reject(new Error('Startup exited ' + code + ': ' + stderr)); });
    });
    const result = spawnSync(process.execPath, [path.join(root, 'scripts/login-client.mjs')], { cwd: directory, env: { ...env, DEMO_URL: base }, encoding: 'utf8', timeout: 15000 });
    if (result.error || result.status !== 0) throw new Error(result.error?.message || result.stderr || result.stdout);
    assert.match(result.stdout, /Login: 200 Bearer 600 buyer-a/);
    assert.match(result.stdout, /Orders: 200 total 0/);
    assert.equal(result.stdout.includes(password), false);
    const response = await fetch(base + '/api/v1/orders');
    assert.equal(response.status, 401); await response.arrayBuffer();
    console.log(framework + ': actual child-process bootstrap, local .env, password login client and protected tenant order list passed');
  } finally {
    if (child && child.exitCode === null) { const closed = new Promise(resolve => child.once('exit', resolve)); child.kill(); await closed; }
    fs.rmSync(directory, { recursive: true, force: true });
  }
}
async function main() { for (const framework of ['express', 'koa']) await check(framework); }
void main().catch(error => { console.error(error.message); process.exitCode = 1; });
