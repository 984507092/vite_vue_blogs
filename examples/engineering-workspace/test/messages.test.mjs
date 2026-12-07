import { it, expect } from 'vitest'
import { parseFrameMessage } from '@eng/contracts'
import { acceptFrameMessage } from '@eng/domain'
const data = { channel: 'engineering-lab', version: 1, type: 'status', text: 'ready' }
it('validates the public protocol and rejects additional fields', () => {
  expect(parseFrameMessage(data)).toEqual(data)
  for (const bad of [null, [], { ...data, version: 2 }, { ...data, type: 'execute' }, { ...data, text: 'x'.repeat(201) }, { ...data, secret: 'not-allowed' }, { ...data, channel: 'other' }]) {
    expect(() => parseFrameMessage(bad)).toThrow('invalid_message')
  }
})
it('requires both exact origin and the expected iframe window', () => {
  const source = {}
  expect(acceptFrameMessage({ origin: 'http://127.0.0.1:3571', source, data }, 'http://127.0.0.1:3571', source)).toEqual(data)
  expect(() => acceptFrameMessage({ origin: 'http://evil.example', source, data }, 'http://127.0.0.1:3571', source)).toThrow('untrusted_message')
  expect(() => acceptFrameMessage({ origin: 'http://127.0.0.1:3571', source: {}, data }, 'http://127.0.0.1:3571', source)).toThrow('untrusted_message')
})
