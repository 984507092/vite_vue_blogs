import assert from 'node:assert/strict'
import { parseFrameMessage } from './src/index.js'
assert.equal(parseFrameMessage({ channel: 'engineering-lab', version: 1, type: 'ready', text: 'ok' }).type, 'ready')
console.log('contracts verified')
