import { API_BODY_MAX_BYTES, InputError } from './validation.ts';
export function assertSameOrigin(request: Request, expectedOrigin = new URL(request.url).origin) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== expectedOrigin) throw new InputError('Same-origin mutation required', 403);
}
export async function readBoundedJson(request: Request): Promise<unknown> {
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    throw new InputError('Expected application/json', 415);
  }
  if (!request.body) throw new InputError('JSON body required');
  const reader = request.body.getReader();
  const pieces: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > API_BODY_MAX_BYTES) { await reader.cancel(); throw new InputError('Body exceeds 32 KiB', 413); }
      pieces.push(value);
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(pieces)));
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError('Invalid UTF-8 JSON');
  } finally { reader.releaseLock(); }
}
