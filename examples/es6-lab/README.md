# ES2015 inventory lab

Node.js 22+ runs the project and Node's test harness. No npm installation, external server or API key is required.

```powershell
npm test
npm start
```

Domain implementation uses ES2015 classes, modules, Map, Set, iterators, generators, destructuring, defaults and object utilities. Node host APIs and `node:test` are later runtime facilities, not ES2015 syntax features. `src/serialize.mjs` uses Node Buffer for a byte limit. BigInt, async/await, object spread, optional chaining and private fields are deliberately not presented as ES2015.

The project models in-memory inventory, exact safe-integer cents, stock adjustment, deduplicated titles, snapshot iteration and validated JSON restore. It has no multi-process database transaction, authentication or durable automatic storage. Integer money is limited to Number safe ranges; decimal input rejects exponent notation, excess precision, negatives and ambiguous leading zeroes. State snapshots are shallow copies of flat records.

`Inventory.items` is a public Map. Query snapshots prevent accidental write-through through returned records, but callers can still bypass methods by mutating that Map directly. This teaching project relies on the method contract, not enforced state privacy. JSON restore accepts at most 1 MiB of UTF-8 text and 10,000 items; it validates adopted fields but has no separate recursive-depth limit for ignored fields.

The default tests cover exact maximum-safe cents, rejection of the next cent, rejected quantity changes preserving prior state, multiplication and accumulated-total overflow, malformed/oversized snapshots, and real multi-file ESM live bindings versus default-expression snapshots. Domain code remains within ES2015 language features; no BigInt or decimal dependency is required.

`npm run check:lessons` is an author check that executes standalone JavaScript fences and the project-root import examples in the repository's ES6 course. Real multi-file module fixtures run through `npm test`. A standalone ZIP does not contain those Markdown files, so the normal project commands are only `npm test` and `npm start`.
