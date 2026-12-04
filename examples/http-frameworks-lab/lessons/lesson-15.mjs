import assert from 'node:assert/strict'
import { inspectMissingExport } from '../dist/src/nest-app.js'
await assert.rejects(inspectMissingExport(), /MissingExportConsumer|HiddenClock/)
console.log('importing a module does not expose its private providers')
