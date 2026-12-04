import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { HttpError } from './errors.js';

export class NoteStore {
  #file;
  #notes;
  #pending = Promise.resolve();

  constructor(file, notes) {
    this.#file = file;
    this.#notes = notes;
  }

  static async open(file) {
    await mkdir(dirname(file), { recursive: true });
    let notes = [];
    try {
      notes = JSON.parse(await readFile(file, 'utf8'));
      if (!Array.isArray(notes) || notes.some(note => !note || typeof note.id !== 'string' || typeof note.title !== 'string' || typeof note.content !== 'string' || !Array.isArray(note.tags) || note.tags.some(tag => typeof tag !== 'string') || typeof note.createdAt !== 'string' || typeof note.updatedAt !== 'string')) {
        throw new Error('notes.json 数据结构无效');
      }
      if (new Set(notes.map(note => note.id)).size !== notes.length) throw new Error('notes.json 存在重复 id');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    return new NoteStore(file, notes);
  }

  async list({ page, limit, q, tag }) {
    await this.#pending;
    const needle = q.toLocaleLowerCase();
    const filtered = this.#notes.filter(note => (!needle || `${note.title}\n${note.content}`.toLocaleLowerCase().includes(needle)) && (!tag || note.tags.includes(tag)))
      .toSorted((left, right) => right.createdAt.localeCompare(left.createdAt) || left.id.localeCompare(right.id));
    return structuredClone({ data: filtered.slice((page - 1) * limit, page * limit), total: filtered.length, page, limit });
  }

  async get(identifier) {
    await this.#pending;
    const note = this.#notes.find(item => item.id === identifier);
    if (!note) throw new HttpError(404, 'NOT_FOUND', '笔记不存在');
    return structuredClone(note);
  }

  #mutate(operation) {
    const task = this.#pending.then(async () => {
      const next = structuredClone(this.#notes);
      const result = operation(next);
      const temporaryFile = `${this.#file}.${randomUUID()}.tmp`;
      await writeFile(temporaryFile, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
      await rename(temporaryFile, this.#file);
      this.#notes = next;
      return structuredClone(result);
    });
    this.#pending = task.catch(() => {});
    return task;
  }

  create(input) {
    return this.#mutate(notes => {
      const timestamp = new Date().toISOString();
      const note = { id: randomUUID(), ...input, createdAt: timestamp, updatedAt: timestamp };
      notes.push(note);
      return note;
    });
  }

  update(identifier, input) {
    return this.#mutate(notes => {
      const note = notes.find(item => item.id === identifier);
      if (!note) throw new HttpError(404, 'NOT_FOUND', '笔记不存在');
      Object.assign(note, input, { updatedAt: new Date().toISOString() });
      return note;
    });
  }

  delete(identifier) {
    return this.#mutate(notes => {
      const index = notes.findIndex(item => item.id === identifier);
      if (index < 0) throw new HttpError(404, 'NOT_FOUND', '笔记不存在');
      notes.splice(index, 1);
      return null;
    });
  }

  flush() {
    return this.#pending;
  }
}
