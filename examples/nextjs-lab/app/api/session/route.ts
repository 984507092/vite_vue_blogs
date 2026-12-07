import { NextResponse } from 'next/server';
import { assertSameOrigin, readBoundedJson } from '../../../src/core/http';
import { InputError, parseUser } from '../../../src/core/validation';
import { createSessionToken, SESSION_COOKIE, SESSION_MILLISECONDS } from '../../../src/core/session';
import { appOrigin, secret, validLoginCode } from '../../../src/lib/server';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  try {
    assertSameOrigin(request, appOrigin());
    const input = await readBoundedJson(request);
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new InputError('Expected login data');
    const body = input as Record<string, unknown>;
    if (Object.keys(body).some(key => !['user', 'code'].includes(key))) throw new InputError('Unexpected login field');
    const user = parseUser(body.user);
    if (typeof body.code !== 'string' || body.code.length > 200 || !validLoginCode(body.code)) {
      return NextResponse.json({ error: 'Invalid demo credentials' }, { status: 401 });
    }
    const response = NextResponse.json({ data: { user } }, { headers: { 'cache-control': 'private, no-store' } });
    response.cookies.set(SESSION_COOKIE, createSessionToken(user, secret()), {
      httpOnly: true, sameSite: 'lax', secure: process.env.SESSION_SECURE_COOKIE === 'true',
      maxAge: SESSION_MILLISECONDS / 1000, path: '/',
    });
    return response;
  } catch (error) {
    if (error instanceof InputError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: 'Login configuration unavailable' }, { status: 500 });
  }
}
