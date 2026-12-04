# TypeScript lab

Uses TypeScript 5.9.3 as a fixed teaching baseline, strict NodeNext ESM, Node.js 22+, and no runtime dependencies. This version choice does not claim to be the newest compiler.

```powershell
npm ci
npm run typecheck
npm test
npm run test:types
npm run test:modules
npm start
```

Modules: runtime-validated article DTO and pagination, revision-protected CRUD repository, typed event bus, isolated store snapshots, parser-based HTTP client, discriminated schema form. `src/type-checks.ts` verifies important inferred contracts at compile time. Runtime tests cover malformed network data, HTTP failures, revision conflicts, mutation isolation and form key validation. Tests use injected `fetch` and require no network or API keys.

The client requires a parser rather than pretending `get<T>()` validates JSON. `readonly` is shallow static protection; the store clones serializable data to isolate snapshots. The event bus is synchronous in-process delivery, not a durable queue. The repository is in-memory single-process teaching code, not a transactional database. Schema examples deliberately cover only text and number fields.

`npm test` runs all 9 runtime tests, including revision-protected deletion and the 4 boundary regressions under `lessons/`: normalized URLs stay on the configured origin, runtime patches cannot replace IDs, response schemas enforce size/count limits, and network/abort/JSON/schema errors preserve their causes. `test:types` separately checks 2 accepted and 10 rejected compile-time examples; `test:modules` compiles and runs the declaration/module-augmentation fixture. See `lessons/README.md` for workspace and author-only Markdown checks.

Responses are bounded by schema item/field limits after JSON parsing; this small client does not yet implement streaming response-byte limits. The repository provides create/get/update/remove/list; removal checks the current revision and distinguishes conflict from absence. Authentication and persistent storage remain explicit extensions. Form schemas are fixed trusted source configuration, not a complete arbitrary external-schema importer.
