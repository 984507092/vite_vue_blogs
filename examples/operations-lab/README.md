# Operations lab

Requires Node.js 22+. No runtime dependencies, paid API, or production account. `npm test` verifies actual HTTP probes and snapshot recovery; `npm start` serves loopback port 3523. Configuration: `PORT`, `HOST`, `APP_VERSION`, `DATA_DIRECTORY`.

Routes: `/health/live`, `/health/ready`, `/version`, `/notes`, `/metrics`. Structured logs contain a generated request ID. Metrics are teaching JSON, not a Prometheus exporter. There is no authentication; keep the sample on loopback or an isolated lab network.

Container exercise requires an available Docker daemon:

```bash
docker compose config
docker compose up -d --build
curl -i http://127.0.0.1:8088/health/ready
curl -i http://127.0.0.1:8088/version
```

The application has a persistent named volume and runs as an unprivileged user; Nginx publishes only loopback 8088. This single-host setup is not zero-downtime or high-availability certification. TLS and public production deployment are not configured.

## Host-process backup

Run `npm start` first so the host data directory exists. The default is `./data`; if you set `DATA_DIRECTORY`, pass that actual directory instead.

```bash
node scripts/backup.mjs ./data ./backups
node scripts/restore.mjs ./backups/ACTUAL-SNAPSHOT-NAME.json ./restore-check
```

## Compose-volume backup

Compose stores live data in the `app-data` named volume at `/app/data`, not in the host `./data`. Run the backup inside the app container. The `app-backups` named volume persists snapshots independently of container recreation.

```bash
docker compose exec app node scripts/backup.mjs /app/data /app/backups
docker compose exec app node scripts/restore.mjs /app/backups/ACTUAL-SNAPSHOT-NAME.json /app/restore-check
docker compose exec app node -e "const fs=require('node:fs');process.exit(fs.readFileSync('/app/data/notes.json','utf8')===fs.readFileSync('/app/restore-check/notes.json','utf8')?0:1)"
docker compose cp app:/app/backups/. ./backups-container
```

Replace the snapshot name with the exact path printed by backup. Use a new empty restore directory on each exercise. The compare command exits zero for equal content; original live data is not overwritten. `compose cp` exports snapshots to the host for additional backup; copy them to a separate controlled device for host-loss protection. `docker compose down -v` removes both named volumes, including snapshots.

Recovery verifies SHA-256 and a basic schema and refuses an existing target. The hash detects accidental corruption, not malicious rewriting by a party who can recompute it. This JSON-file example is not a database backup tool. Retain older snapshots and test isolated recovery before touching authoritative data. Container-path commands require a running Docker daemon and must be validated separately from host-process tests.
