# Redis learning lab

Requires Node.js 22+ and a local Redis 7+ server. This project binds the HTTP server to loopback and has no production authentication. The JSON file repository is a teaching substitute for a database. No paid service is required.

```powershell
npm ci
docker compose up -d
npm test
npm run test:integration
npm start
```

Configuration: `REDIS_URL` defaults to `redis://127.0.0.1:6389`, `PORT` to `3513`, and `REDIS_PREFIX` to `learning:redis:demo`. Set environment variables in your shell; `.env.example` documents names and is not loaded automatically.

Try `GET /health`, `GET /articles/1` twice, `GET /articles/missing` twice, `POST /rate-check` six times, then `POST /jobs` with JSON `{"taskId":"task-1"}` and `POST /jobs/consume`. Repeat the same task ID to see deduplication. HTTP routes are a local demonstration, not an authorization system.

Integration tests require loopback, use random isolated key prefixes, and remove only their own keys. They validate real Redis TTL, Lua atomic counting, lock ownership, cache coalescing, and Stream acknowledgement. Unit tests do not prove those server semantics. The test uses Redis 7-compatible core commands; it does not certify Sentinel, Cluster, failover, production load, or zero data loss.

Locks are leases and do not stop expired owners from writing external resources. Stream processing records the result then acknowledges and may be repeated after interruption. This demo result record is in Redis, with its persistence and eviction limits. Important side effects need idempotency in the authoritative transaction.

Stop containers with `docker compose stop`. Removing the named volume deletes the Redis lab data; preserve it if you need the data.
