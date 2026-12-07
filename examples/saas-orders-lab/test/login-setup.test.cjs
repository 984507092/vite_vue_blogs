const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
test('setup makes random login secret; setup-login appends safely without replacing old env', context => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'login-setup-'));
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  function run(script) { return spawnSync(process.execPath, [path.resolve(__dirname, '../scripts', script)], { cwd: directory, encoding: 'utf8' }); }
  assert.equal(run('init-env.cjs').status, 0);
  const initial = fs.readFileSync(path.join(directory, '.env'), 'utf8');
  const password = initial.match(/^LEARNING_LOGIN_PASSWORD=([a-f0-9]{48})$/m)[1];
  assert.equal(run('init-env.cjs').status, 1);
  assert.equal(run('setup-login.cjs').status, 0);
  assert.equal(fs.readFileSync(path.join(directory, '.env'), 'utf8'), initial);
  fs.writeFileSync(path.join(directory, '.env'), 'TOKEN_SECRET=unchanged\nORDERS_DB=.data/keep.sqlite');
  const appended = run('setup-login.cjs'); assert.equal(appended.status, 0);
  const changed = fs.readFileSync(path.join(directory, '.env'), 'utf8');
  assert.ok(changed.startsWith('TOKEN_SECRET=unchanged\nORDERS_DB=.data/keep.sqlite\nLEARNING_LOGIN_PASSWORD='));
  const newPassword = changed.match(/^LEARNING_LOGIN_PASSWORD=(.+)$/m)[1];
  assert.notEqual(newPassword, password);
  assert.equal(appended.stdout.includes(newPassword), false);
  run('setup-login.cjs'); assert.equal(fs.readFileSync(path.join(directory, '.env'), 'utf8'), changed);
  assert.equal(fs.existsSync(path.join(directory, '.env.login-setup.lock')), false);
});
