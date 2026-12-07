import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { InputError, parseUser } from './validation.ts';
import type { UserId } from './validation.ts';
export const SESSION_COOKIE = 'next-learning-session';
export const SESSION_MILLISECONDS = 8 * 60 * 60 * 1000;
function sign(value: string, secret: string) { return createHmac('sha256', secret).update(value).digest('base64url'); }
export function createSessionToken(userId: UserId, secret: string, now = Date.now()) {
  parseUser(userId);
  if (secret.length < 32) throw new InputError('Session secret must contain at least 32 characters', 500);
  const payload = Buffer.from(JSON.stringify({ userId, expiresAt: now + SESSION_MILLISECONDS, nonce: randomUUID() })).toString('base64url');
  return payload + '.' + sign(payload, secret);
}
export function readSessionToken(token: string | undefined, secret: string, now = Date.now()): { userId: UserId; expiresAt: number } | null {
  if (!token || token.length > 2000 || secret.length < 32) return null;
  const pieces = token.split('.');
  if (pieces.length !== 2) return null;
  const [payload, signature] = pieces as [string, string];
  const expected = Buffer.from(sign(payload, secret));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  try {
    const value = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!Number.isSafeInteger(value.expiresAt) || value.expiresAt <= now || value.expiresAt > now + SESSION_MILLISECONDS) return null;
    return { userId: parseUser(value.userId), expiresAt: value.expiresAt };
  } catch { return null; }
}
export function cookieToken(request: Request) {
  const cookie = request.headers.get('cookie') ?? '';
  const value = cookie.split(';').map(part => part.trim()).find(part => part.startsWith(SESSION_COOKIE + '='));
  return value?.slice(SESSION_COOKIE.length + 1);
}
