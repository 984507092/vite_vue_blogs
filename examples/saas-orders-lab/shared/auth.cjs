const { createHmac, timingSafeEqual } = require('node:crypto');
const { TextDecoder } = require('node:util');
const { fail } = require('./errors.cjs');
const ISSUER = 'saas-orders-fixture';
const AUDIENCE = 'saas-orders-api';
const memberships = Object.freeze({
  'buyer-a': { 'tenant-a': 'buyer' },
  'buyer-b': { 'tenant-a': 'buyer', 'tenant-b': 'buyer' },
  'warehouse-a': { 'tenant-a': 'warehouse' }
});
const permissions = Object.freeze({
  buyer: ['orders:read', 'orders:create', 'orders:cancel', 'orders:receive'],
  warehouse: ['orders:read', 'orders:ship']
});
function secretValue(secret) {
  if (typeof secret !== 'string' || Buffer.byteLength(secret) < 32) throw new Error('TOKEN_SECRET must contain at least 32 bytes; generate a local random secret');
  return secret;
}
function signature(data, secret) { return createHmac('sha256', secretValue(secret)).update(data).digest('base64url'); }
function issueToken(sub, secret, { now = Math.floor(Date.now() / 1000), lifetime = 600 } = {}) {
  if (!Object.hasOwn(memberships, sub)) throw new Error('Unknown fixture subject');
  if (!Number.isSafeInteger(lifetime) || lifetime < 1 || lifetime > 3600) throw new Error('lifetime must be 1..3600 seconds');
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const data = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode({ iss: ISSUER, aud: AUDIENCE, sub, iat: now, exp: now + lifetime });
  return data + '.' + signature(data, secret);
}
function verifyBearer(header, secret, now = Math.floor(Date.now() / 1000)) {
  secretValue(secret);
  const invalid = () => fail(401, 'UNAUTHENTICATED', 'A valid Bearer access token is required');
  if (typeof header !== 'string' || header.length > 4096 || !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(header)) invalid();
  const parts = header.slice(7).split('.');
  const expected = Buffer.from(signature(parts[0] + '.' + parts[1], secret));
  const received = Buffer.from(parts[2]);
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) invalid();
  let headerValue, claims;
  try {
    for (const part of parts.slice(0, 2)) if (Buffer.from(part, 'base64url').toString('base64url') !== part) invalid();
    const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
    headerValue = JSON.parse(decoder.decode(Buffer.from(parts[0], 'base64url')));
    claims = JSON.parse(decoder.decode(Buffer.from(parts[1], 'base64url')));
  } catch { invalid(); }
  if (!headerValue || headerValue.alg !== 'HS256' || headerValue.typ !== 'JWT' || Object.keys(headerValue).length !== 2) invalid();
  if (!claims || claims.iss !== ISSUER || claims.aud !== AUDIENCE || typeof claims.sub !== 'string' || !Object.hasOwn(memberships, claims.sub)) invalid();
  if (!Number.isSafeInteger(claims.iat) || !Number.isSafeInteger(claims.exp) || claims.exp <= now || claims.iat > now + 5 || claims.exp <= claims.iat || claims.exp - claims.iat > 3600) invalid();
  return claims.sub;
}
function principalFor(sub, tenantId) {
  if (typeof sub !== 'string' || !Object.hasOwn(memberships, sub)) fail(401, 'UNAUTHENTICATED', 'Unknown fixture subject');
  const role = typeof tenantId === 'string' && Object.hasOwn(memberships[sub], tenantId) ? memberships[sub][tenantId] : null;
  if (!role) fail(403, 'TENANT_FORBIDDEN', 'Select an allowed X-Tenant-Id');
  return principalFromMembership(sub, tenantId, role);
}
function principalFromMembership(sub, tenantId, role) {
  if (typeof sub !== 'string' || typeof tenantId !== 'string' || !Object.hasOwn(permissions, role)) fail(403, 'TENANT_FORBIDDEN', 'Invalid membership');
  return Object.freeze({ sub, tenantId, role, permissions: Object.freeze([...permissions[role]]) });
}
function assertPermission(principal, permission) {
  // Only call with a server-resolved membership; the domain always reloads it.
  const current = principalFromMembership(principal?.sub, principal?.tenantId, principal?.role);
  if (!current.permissions.includes(permission)) fail(403, 'FORBIDDEN', 'Permission denied');
  return current;
}
module.exports = { ISSUER, AUDIENCE, issueToken, verifyBearer, principalFor, principalFromMembership, assertPermission, secretValue };
