import hashlib
import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

from .schemas import CreateTask, PatchTask


class ConflictError(Exception):
    """The caller must change the key or reload the current version."""


class NotFoundError(Exception):
    """A missing resource and someone else's resource share this result."""


class TaskRepository:
    def __init__(self, database_path: Path):
        self.database_path = database_path

    @contextmanager
    def connection(self, *, write: bool = False):
        # A connection is opened, used, committed/rolled back and closed in one
        # synchronous operation. No connection crosses a thread boundary.
        connection = sqlite3.connect(self.database_path, timeout=5, isolation_level=None)
        connection.row_factory = sqlite3.Row
        try:
            connection.execute("PRAGMA foreign_keys = ON")
            if write:
                connection.execute("BEGIN IMMEDIATE")
            yield connection
            if write:
                connection.commit()
        except BaseException:
            if connection.in_transaction:
                connection.rollback()
            raise
        finally:
            connection.close()

    def initialize(self):
        self.database_path.parent.mkdir(parents=True, exist_ok=True)
        with self.connection(write=True) as connection:
            connection.execute("""
                CREATE TABLE IF NOT EXISTS tasks (
                    id TEXT PRIMARY KEY,
                    owner TEXT NOT NULL,
                    title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 120),
                    body TEXT NOT NULL CHECK(length(body) <= 10000),
                    status TEXT NOT NULL CHECK(status IN ('todo', 'done')),
                    version INTEGER NOT NULL CHECK(version > 0)
                )
            """)
            connection.execute("""
                CREATE TABLE IF NOT EXISTS idempotency (
                    owner TEXT NOT NULL,
                    request_key TEXT NOT NULL,
                    fingerprint TEXT NOT NULL,
                    response_json TEXT NOT NULL,
                    PRIMARY KEY(owner, request_key)
                )
            """)

    def ready(self):
        with self.connection() as connection:
            connection.execute("SELECT id FROM tasks LIMIT 1").fetchall()
            connection.execute("SELECT owner FROM idempotency LIMIT 1").fetchall()

    def list_for(self, owner: str) -> list[dict]:
        with self.connection() as connection:
            rows = connection.execute(
                "SELECT id, owner, title, body, status, version FROM tasks WHERE owner = ? ORDER BY rowid DESC LIMIT 200",
                (owner,),
            ).fetchall()
            return [dict(row) for row in rows]

    def create(self, owner: str, request_key: str, payload: CreateTask) -> tuple[dict, bool]:
        # Defaults and title normalization have already run in Pydantic.
        canonical = json.dumps(payload.model_dump(), sort_keys=True, ensure_ascii=False, separators=(",", ":"))
        fingerprint = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
        with self.connection(write=True) as connection:
            previous = connection.execute(
                "SELECT fingerprint, response_json FROM idempotency WHERE owner = ? AND request_key = ?",
                (owner, request_key),
            ).fetchone()
            if previous is not None:
                if previous["fingerprint"] != fingerprint:
                    raise ConflictError("Idempotency-Key was already used with different content")
                return json.loads(previous["response_json"]), False
            task = {"id": str(uuid4()), "owner": owner, **payload.model_dump(), "version": 1}
            connection.execute(
                "INSERT INTO tasks(id, owner, title, body, status, version) VALUES (?, ?, ?, ?, ?, ?)",
                (task["id"], owner, task["title"], task["body"], task["status"], task["version"]),
            )
            connection.execute(
                "INSERT INTO idempotency(owner, request_key, fingerprint, response_json) VALUES (?, ?, ?, ?)",
                (owner, request_key, fingerprint, json.dumps(task, ensure_ascii=False)),
            )
            return task, True

    def patch(self, owner: str, task_id: str, payload: PatchTask) -> dict:
        with self.connection(write=True) as connection:
            task = connection.execute(
                "SELECT id, owner, title, body, status, version FROM tasks WHERE id = ? AND owner = ?",
                (task_id, owner),
            ).fetchone()
            if task is None:
                raise NotFoundError("Task not found")
            result = connection.execute(
                "UPDATE tasks SET status = ?, version = version + 1 WHERE id = ? AND owner = ? AND version = ?",
                (payload.status, task_id, owner, payload.version),
            )
            if result.rowcount != 1:
                raise ConflictError("Task version changed; reload before retrying")
            return {**dict(task), "status": payload.status, "version": payload.version + 1}
