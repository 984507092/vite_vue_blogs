import { assertSameOrigin, readBoundedJson } from './http.ts';
import { hasRepositoryCode } from './repository.ts';
import type { NotesRepository } from './repository.ts';
import { InputError, parseNoteInput, parseRevision, parseSearch } from './validation.ts';
import type { UserId } from './validation.ts';
export function createNotesApi(repository: NotesRepository, authenticate: (request: Request) => UserId | null, expectedOrigin?: string) {
  const response = (data: unknown, status = 200) => Response.json(data, {
    status, headers: { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' },
  });
  async function handle(request: Request, operation: (owner: UserId) => Promise<Response>) {
    try {
      const owner = authenticate(request);
      if (!owner) return response({ error: 'Authentication required' }, 401);
      if (!['GET', 'HEAD'].includes(request.method)) assertSameOrigin(request, expectedOrigin);
      return await operation(owner);
    } catch (error) {
      if (error instanceof InputError) return response({ error: error.message }, error.status);
      if (hasRepositoryCode(error, 'NOTE_NOT_FOUND')) return response({ error: error.message }, 404);
      if (hasRepositoryCode(error, 'NOTE_CONFLICT')) return response({ error: error.message }, 409);
      console.error('notes_api_failed', error instanceof Error ? error.name : 'unknown');
      return response({ error: 'Notes are temporarily unavailable' }, 500);
    }
  }
  return {
    list: (request: Request) => handle(request, async owner => response({
      data: await repository.list(owner, parseSearch(new URL(request.url).searchParams.get('q'))),
    })),
    get: (request: Request, id: string) => handle(request, async owner => response({ data: await repository.get(owner, id) })),
    create: (request: Request) => handle(request, async owner => response({
      data: await repository.create(owner, parseNoteInput(await readBoundedJson(request))),
    }, 201)),
    update: (request: Request, id: string) => handle(request, async owner => {
      const body = await readBoundedJson(request);
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new InputError('Expected update object');
      const { revision, ...fields } = body as Record<string, unknown>;
      return response({ data: await repository.update(owner, id, parseRevision(revision), parseNoteInput(fields)) });
    }),
    remove: (request: Request, id: string) => handle(request, async owner => {
      const body = await readBoundedJson(request);
      if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => key !== 'revision')) throw new InputError('Expected revision only');
      return response({ data: await repository.remove(owner, id, parseRevision((body as Record<string, unknown>).revision)) });
    }),
  };
}
