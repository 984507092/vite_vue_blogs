-- 只在独立教学数据库运行。生产迁移需版本账本、备份和发布协议。
CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY,
  owner text NOT NULL,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (length(body) <= 10000),
  status text NOT NULL CHECK (status IN ('todo', 'done')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tasks_owner_created ON tasks(owner, created_at DESC, id DESC);
CREATE TABLE IF NOT EXISTS jobs (
  id uuid PRIMARY KEY,
  owner text NOT NULL,
  task_id uuid NOT NULL REFERENCES tasks(id),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done')),
  output text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS jobs_pending ON jobs(created_at, id) WHERE status = 'pending';
CREATE TABLE IF NOT EXISTS request_keys (
  owner text NOT NULL,
  key text NOT NULL,
  payload_hash text NOT NULL,
  response jsonb,
  PRIMARY KEY (owner, key)
);
