const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { issueToken, verifyBearer, principalFor } = require('../shared/auth.cjs');
const secret = 'test-only-' + 'a'.repeat(48);
test('fixture verifier checks signature, expiry, algorithm, issuer, audience and subject type', () => {
  const token = issueToken('buyer-a', secret, { now: 100, lifetime: 60 });
  assert.equal(verifyBearer('Bearer ' + token, secret, 101), 'buyer-a');
  for (const header of [undefined, 'Basic x', 'Bearer ' + token.slice(0, -1), 'Bearer ' + token + 'x']) assert.throws(() => verifyBearer(header, secret, 101), error => error.status === 401);
  assert.throws(() => verifyBearer('Bearer ' + token, secret, 160), error => error.status === 401);
  assert.throws(() => verifyBearer('Bearer ' + token, 'other-' + secret, 101), error => error.status === 401);
  const [head, body] = token.split('.').slice(0, 2).map(part => JSON.parse(Buffer.from(part, 'base64url').toString()));
  function sign(h, p) { const data = [h, p].map(value => Buffer.from(JSON.stringify(value)).toString('base64url')).join('.'); return 'Bearer ' + data + '.' + createHmac('sha256', secret).update(data).digest('base64url'); }
  for (const [h, p] of [[{ ...head, alg: 'none' }, body], [head, { ...body, iss: 'evil' }], [head, { ...body, aud: 'other' }], [head, { ...body, sub: ['buyer-a'] }], [head, { ...body, exp: '999' }]]) assert.throws(() => verifyBearer(sign(h, p), secret, 101), error => error.status === 401);
});
test('membership comes from server records and denies arbitrary tenant selection', () => {
  assert.equal(principalFor('buyer-b', 'tenant-b').role, 'buyer');
  assert.throws(() => principalFor('buyer-a', 'tenant-b'), error => error.status === 403);
  assert.throws(() => principalFor('buyer-a', '__proto__'), error => error.status === 403);
  assert.throws(() => principalFor('buyer-a', undefined), error => error.status === 403);
});
test('signed claims with malformed UTF-8 are rejected before JSON interpretation', () => {
  const token = issueToken('buyer-a', secret, { now: 100 });
  const [header, body] = token.split('.');
  const original = Buffer.from(body, 'base64url').toString();
  const malformed = Buffer.concat([Buffer.from(original.slice(0, -1) + ',"extra":"'), Buffer.from([0xff]), Buffer.from('"}')]).toString('base64url');
  const data = header + '.' + malformed;
  const signed = data + '.' + createHmac('sha256', secret).update(data).digest('base64url');
  assert.throws(() => verifyBearer('Bearer ' + signed, secret, 101), error => error.status === 401);
});
