export class InputError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.name = 'InputError'; this.status = status; }
}
export type UserId = 'alice' | 'bob';
export type NoteInput = { title: string; body: string; tags: string[] };
export const NOTE_BODY_MAX_BYTES = 12000;
export const API_BODY_MAX_BYTES = 32768;
export function utf8Bytes(value: string) { return new TextEncoder().encode(value).byteLength; }
export function parseUser(value: unknown): UserId {
  if (value !== 'alice' && value !== 'bob') throw new InputError('Unknown demo user');
  return value;
}
export function parseNoteInput(value: unknown): NoteInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new InputError('Expected a note object');
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some(key => !['title', 'body', 'tags'].includes(key))) throw new InputError('Unexpected note field');
  if (typeof record.title !== 'string' || typeof record.body !== 'string') throw new InputError('Title and body must be text');
  const title = record.title.trim();
  const body = record.body.trim();
  if (title.length < 1 || title.length > 100) throw new InputError('Title must contain 1–100 characters');
  if (body.length < 1 || utf8Bytes(body) > NOTE_BODY_MAX_BYTES) throw new InputError('正文需要 1–12000 UTF-8 字节（常见中文约 4000 字）');
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(title + body)) throw new InputError('Unsupported control character');
  const tags = record.tags ?? [];
  if (!Array.isArray(tags) || tags.length > 6 || tags.some(tag => typeof tag !== 'string' || tag.trim().length < 1 || tag.trim().length > 24 || /[\u0000-\u001f\u007f]/.test(tag))) {
    throw new InputError('Use up to six tags of 1–24 characters');
  }
  return { title, body, tags: [...new Set(tags.map(tag => (tag as string).trim()))] };
}
export function parseRevision(value: unknown): number {
  const number = typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : value;
  if (!Number.isSafeInteger(number) || (number as number) < 1) throw new InputError('A positive revision is required');
  return number as number;
}
export function parseSearch(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > 80) throw new InputError('Search must be text up to 80 characters');
  return value.trim();
}
