import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { join } from 'node:path';
import { timingSafeEqual } from 'node:crypto';
import { createNotesRepository } from '../core/repository.ts';
import { createNotesApi } from '../core/api.ts';
import { cookieToken, createSessionToken, readSessionToken, SESSION_COOKIE, SESSION_MILLISECONDS } from '../core/session.ts';
import type { UserId } from '../core/validation.ts';
const runtimeState = globalThis as typeof globalThis & { notesTeachingRepository?: ReturnType<typeof createNotesRepository> };
const dataName = process.env.NOTES_DATA_NAME ?? 'notes.json';
if (!/^[a-zA-Z0-9_-]+\.json$/.test(dataName)) throw new Error('NOTES_DATA_NAME must be a simple JSON filename');
export const repository = runtimeState.notesTeachingRepository ??= createNotesRepository(join(
  process.cwd(), '.data', dataName));
export function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error('Configure SESSION_SECRET with at least 32 characters');
  return value;
}
export function appOrigin() {
  const origin = process.env.APP_ORIGIN ?? 'http://127.0.0.1:3600';
  const parsed = new URL(origin);
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== origin) throw new Error('APP_ORIGIN must be an exact HTTP origin');
  return origin;
}
export function validLoginCode(value: string) {
  const configured = process.env.TEACHING_LOGIN_CODE;
  if (!configured || configured.length < 12) throw new Error('Configure TEACHING_LOGIN_CODE with at least 12 characters');
  const expected = Buffer.from(configured);
  const received = Buffer.from(value);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
export async function currentUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return readSessionToken(token, secret())?.userId ?? null;
}
export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect('/login');
  return user;
}
export async function setSession(user: UserId) {
  (await cookies()).set(SESSION_COOKIE, createSessionToken(user, secret()), {
    httpOnly: true, sameSite: 'lax', secure: process.env.SESSION_SECURE_COOKIE === 'true',
    path: '/', maxAge: SESSION_MILLISECONDS / 1000,
  });
}
export async function clearSession() { (await cookies()).delete(SESSION_COOKIE); }
export function userFromRequest(request: Request) { return readSessionToken(cookieToken(request), secret())?.userId ?? null; }
export const notesApi = createNotesApi(repository, userFromRequest, appOrigin());
