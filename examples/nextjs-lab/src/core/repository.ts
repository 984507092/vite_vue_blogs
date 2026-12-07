import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { InputError, parseNoteInput, parseRevision, parseSearch, parseUser } from './validation.ts';
import type { NoteInput, UserId } from './validation.ts';
export type Note = NoteInput & { id: string; owner: UserId; revision: number; createdAt: string; updatedAt: string };
export class NotFoundError extends Error { code = 'NOTE_NOT_FOUND'; constructor() { super('Note not found'); this.name = 'NotFoundError'; } }
export class ConflictError extends Error { code = 'NOTE_CONFLICT'; constructor() { super('This note changed; reload before saving'); this.name = 'ConflictError'; } }
export function hasRepositoryCode(error: unknown, code: 'NOTE_NOT_FOUND' | 'NOTE_CONFLICT'): error is Error {
  return error instanceof Error && 'code' in error && error.code === code;
}
type Document = { version: 1; notes: Note[] };
export function createNotesRepository(file: string) {
  let queue: Promise<unknown> = Promise.resolve();
  async function load(): Promise<Document> {
    let raw: string;
    try { raw = await readFile(file, 'utf8'); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { version: 1, notes: [] }; throw error; }
    if (Buffer.byteLength(raw) > 8 * 1024 * 1024) throw new Error('Teaching data file exceeds 8 MiB');
    const value = JSON.parse(raw) as Document;
    if (value?.version !== 1 || !Array.isArray(value.notes) || value.notes.length > 2000) throw new Error('Invalid data file');
    const ids = new Set<string>();
    for (const note of value.notes) {
      parseUser(note.owner);
      parseNoteInput({ title: note.title, body: note.body, tags: note.tags });
      parseRevision(note.revision);
      if (typeof note.id !== 'string' || !/^[a-f0-9-]{36}$/.test(note.id) || ids.has(note.id) ||
          !Number.isFinite(Date.parse(note.createdAt)) || !Number.isFinite(Date.parse(note.updatedAt))) throw new Error('Invalid stored note');
      ids.add(note.id);
    }
    return value;
  }
  async function save(value: Document) {
    const serialized = JSON.stringify(value, null, 2);
    if (Buffer.byteLength(serialized) > 8 * 1024 * 1024) throw new InputError('Teaching data file exceeds 8 MiB', 409);
    await mkdir(dirname(file), { recursive: true });
    const temporary = file + '.' + randomUUID() + '.tmp';
    try { await writeFile(temporary, serialized, { flag: 'wx' }); await rename(temporary, file); }
    finally { await rm(temporary, { force: true }); }
  }
  function mutate<Value>(operation: (document: Document) => Value): Promise<Value> {
    const task = queue.then(async () => {
      const document = await load();
      const result = operation(document);
      await save(document);
      return structuredClone(result);
    });
    queue = task.catch(() => {});
    return task;
  }
  function find(document: Document, owner: UserId, id: string) {
    const note = document.notes.find(item => item.id === id && item.owner === owner);
    if (!note) throw new NotFoundError();
    return note;
  }
  return {
    async list(owner: UserId, search: string) {
      parseUser(owner);
      const query = parseSearch(search).toLocaleLowerCase();
      await queue;
      const document = await load();
      return structuredClone(document.notes.filter(note => note.owner === owner &&
        [note.title, note.body, ...note.tags].join(' ').toLocaleLowerCase().includes(query))
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)));
    },
    async get(owner: UserId, id: string) {
      parseUser(owner); await queue; return structuredClone(find(await load(), owner, id));
    },
    async create(owner: UserId, input: NoteInput) {
      parseUser(owner); const fields = parseNoteInput(input);
      return mutate(document => {
        if (document.notes.length >= 2000) throw new InputError('Teaching repository is full', 409);
        const date = new Date().toISOString();
        const note: Note = { ...fields, id: randomUUID(), owner, revision: 1, createdAt: date, updatedAt: date };
        document.notes.push(note); return note;
      });
    },
    async update(owner: UserId, id: string, revision: number, input: NoteInput) {
      parseUser(owner); const expected = parseRevision(revision); const fields = parseNoteInput(input);
      return mutate(document => {
        const note = find(document, owner, id);
        if (note.revision !== expected) throw new ConflictError();
        Object.assign(note, fields, { revision: note.revision + 1, updatedAt: new Date().toISOString() });
        return note;
      });
    },
    async remove(owner: UserId, id: string, revision: number) {
      parseUser(owner); const expected = parseRevision(revision);
      return mutate(document => {
        const note = find(document, owner, id);
        if (note.revision !== expected) throw new ConflictError();
        document.notes = document.notes.filter(item => item.id !== note.id);
        return { id };
      });
    },
  };
}
export type NotesRepository = ReturnType<typeof createNotesRepository>;
