const { randomBytes } = require('node:crypto');
const { writeFileSync } = require('node:fs');
try {
  writeFileSync('.env', 'TOKEN_SECRET=' + randomBytes(32).toString('hex') + '\nLEARNING_LOGIN_PASSWORD=' + randomBytes(24).toString('hex') + '\nORDERS_DB=.data/orders.sqlite\nNODE_PORT=3520\nNEST_PORT=3521\n', { flag: 'wx', mode: 0o600 });
  console.log('Created local .env with random signing and learning-login secrets. Existing files are never overwritten. Read the password locally; do not share it.');
} catch (error) { console.error(error.code === 'EEXIST' ? '.env already exists; reuse it or edit it locally.' : error.message); process.exitCode = 1; }
