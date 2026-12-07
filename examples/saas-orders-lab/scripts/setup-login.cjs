const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
let lock;
try {
  lock = fs.openSync('.env.login-setup.lock', 'wx', 0o600);
  const content = fs.readFileSync('.env', 'utf8');
  if (/^\s*(?:export\s+)?LEARNING_LOGIN_PASSWORD\s*=/m.test(content)) {
    console.log('LEARNING_LOGIN_PASSWORD already exists; no value was changed.');
  } else {
    fs.appendFileSync('.env', (content.endsWith('\n') ? '' : '\n') + 'LEARNING_LOGIN_PASSWORD=' + randomBytes(24).toString('hex') + '\n');
    console.log('Added a random learning-login password to existing .env. Existing settings were preserved. Read it locally; it is never printed here.');
  }
} catch (error) { console.error(error.code === 'ENOENT' ? 'Run npm run setup first to create .env.' : 'Could not append login configuration: ' + error.code); process.exitCode = 1; }
finally { if (lock !== undefined) { fs.closeSync(lock); fs.unlinkSync('.env.login-setup.lock'); } }
