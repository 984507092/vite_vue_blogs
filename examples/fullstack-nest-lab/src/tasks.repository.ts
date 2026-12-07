import { ConflictException, Inject, Injectable, NotFoundException, OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Actor } from './auth';
import { LAB_CONFIG, LabConfig } from './config';
import type { CreateTaskDto, TaskStatus, UpdateTaskDto } from './tasks.dto';

export type Task = { id: string; owner: Actor; title: string; body: string; status: TaskStatus; version: number };
export type Creation = { task: Task; replayed: boolean };

@Injectable()
export class TasksRepository implements OnModuleDestroy {
  private readonly database: DatabaseSync;

  constructor(@Inject(LAB_CONFIG) config: LabConfig) {
    mkdirSync(dirname(config.databaseFile), { recursive: true });
    this.database = new DatabaseSync(config.databaseFile);
    try {
      this.database.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
        PRAGMA busy_timeout = 5000;
        CREATE TABLE IF NOT EXISTS tasks (
          id TEXT PRIMARY KEY,
          owner TEXT NOT NULL CHECK (owner IN ('alice', 'bob')),
          title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
          body TEXT NOT NULL CHECK (length(body) <= 10000),
          status TEXT NOT NULL CHECK (status IN ('todo', 'done')),
          version INTEGER NOT NULL CHECK (version >= 1)
        );
        CREATE INDEX IF NOT EXISTS tasks_owner ON tasks(owner);
        CREATE TABLE IF NOT EXISTS request_keys (
          owner TEXT NOT NULL,
          key TEXT NOT NULL,
          fingerprint TEXT NOT NULL,
          response_json TEXT NOT NULL,
          PRIMARY KEY (owner, key)
        );
      `);
    } catch (error) {
      this.database.close();
      throw error;
    }
  }

  list(owner: Actor): Task[] {
    return this.database.prepare('SELECT id, owner, title, body, status, version FROM tasks WHERE owner = ? ORDER BY rowid DESC LIMIT 200').all(owner) as Task[];
  }

  create(owner: Actor, key: string, fingerprint: string, input: CreateTaskDto): Creation {
    return this.transaction(() => {
      const previous = this.database.prepare('SELECT fingerprint, response_json FROM request_keys WHERE owner = ? AND key = ?').get(owner, key);
      if (previous) {
        if (previous.fingerprint !== fingerprint) throw new ConflictException('Idempotency key was already used for different input.');
        return { task: JSON.parse(String(previous.response_json)) as Task, replayed: true };
      }
      const task: Task = { id: randomUUID(), owner, title: input.title, body: input.body, status: input.status, version: 1 };
      this.database.prepare('INSERT INTO tasks (id, owner, title, body, status, version) VALUES (?, ?, ?, ?, ?, ?)')
        .run(task.id, owner, task.title, task.body, task.status, task.version);
      this.database.prepare('INSERT INTO request_keys (owner, key, fingerprint, response_json) VALUES (?, ?, ?, ?)')
        .run(owner, key, fingerprint, JSON.stringify(task));
      return { task, replayed: false };
    });
  }

  update(owner: Actor, id: string, input: UpdateTaskDto): Task {
    return this.transaction(() => {
      const task = this.database.prepare('SELECT id, owner, title, body, status, version FROM tasks WHERE id = ? AND owner = ?').get(id, owner) as Task | undefined;
      if (!task) throw new NotFoundException('Task not found.');
      if (task.version !== input.version) throw new ConflictException('Task version is stale. Read the current task and retry.');
      const result = this.database.prepare('UPDATE tasks SET status = ?, version = version + 1 WHERE id = ? AND owner = ? AND version = ?')
        .run(input.status, id, owner, input.version);
      if (result.changes !== 1) throw new ConflictException('Task version is stale.');
      return { ...task, status: input.status, version: task.version + 1 };
    });
  }

  ready(): boolean {
    return this.database.prepare('SELECT 1 AS ok').get()?.ok === 1;
  }

  private transaction<T>(work: () => T): T {
    this.database.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      this.database.exec('COMMIT');
      return result;
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  onModuleDestroy(): void {
    this.database.close();
  }
}
