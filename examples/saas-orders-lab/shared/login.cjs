const { randomBytes, timingSafeEqual } = require('node:crypto');
const { issueToken, secretValue } = require('./auth.cjs');
const { derivePassword } = require('./password.cjs');
const { object } = require('./validation.cjs');
const { fail } = require('./errors.cjs');
function validateLogin(input) {
  object(input, ['username', 'password']);
  if (typeof input.username !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(input.username)) fail(422, 'VALIDATION', 'Invalid username');
  if (typeof input.password !== 'string' || input.password.length < 1 || input.password.length > 128) fail(422, 'VALIDATION', 'password requires 1..128 characters');
  return { username: input.username, password: input.password };
}
function createLoginService({ domain, secret, learningLoginPassword, now = Date.now }) {
  secretValue(secret);
  const enabled = typeof learningLoginPassword === 'string' && learningLoginPassword.length > 0;
  if (enabled) domain.seedCredentials(learningLoginPassword);
  // Unknown users still perform the same scrypt work; this is not a timing-proof IdP.
  const dummy = { salt: randomBytes(16).toString('hex'), password_hash: randomBytes(64).toString('hex') };
  const buckets = new Map();
  let inFlight = 0;
  function enter(client) {
    const timestamp = now();
    for (const [key, bucket] of buckets) if (bucket.resetAt <= timestamp && bucket.reserved === 0) buckets.delete(key);
    const key = typeof client === 'string' ? client.slice(0, 128) : 'local';
    let bucket = buckets.get(key);
    if (!bucket) {
      if (buckets.size >= 64) fail(429, 'LOGIN_LIMIT', 'Too many login attempts; retry later');
      bucket = { failures: 0, reserved: 0, resetAt: timestamp + 60000 }; buckets.set(key, bucket);
    }
    if (bucket.failures + bucket.reserved >= 5 || inFlight >= 2) fail(429, 'LOGIN_LIMIT', 'Too many login attempts; retry later');
    bucket.reserved++; inFlight++;
    return succeeded => { bucket.reserved--; inFlight--; if (!succeeded) bucket.failures++; };
  }
  async function login(input, client) {
    const { username, password } = validateLogin(input);
    if (!enabled) fail(503, 'LOGIN_UNAVAILABLE', 'Configure local learning login before using this endpoint');
    const release = enter(client);
    let succeeded = false;
    try {
      const account = domain.getCredential(username);
      const stored = account || dummy;
      const derived = await derivePassword(password, stored.salt);
      const expected = Buffer.from(stored.password_hash, 'hex');
      const matched = expected.length === derived.length && timingSafeEqual(expected, derived);
      if (!account || !matched) fail(401, 'INVALID_CREDENTIALS', 'Invalid username or password');
      succeeded = true;
      return { accessToken: issueToken(account.subject, secret), tokenType: 'Bearer', expiresIn: 600, user: { id: account.subject, username: account.username } };
    } finally { release(succeeded); }
  }
  return { login };
}
module.exports = { createLoginService, validateLogin };
