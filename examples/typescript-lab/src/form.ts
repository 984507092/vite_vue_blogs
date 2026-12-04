import { isRecord } from './domain.js'
import type { Result } from './domain.js'

export type Field = { key: string; label: string; kind: 'text'; required: boolean } | { key: string; label: string; kind: 'number'; minimum: number }
export type FormValues = Record<string, string | number>

export function validateForm(fields: readonly Field[], input: unknown): Result<FormValues, Record<string, string>> {
  if (!isRecord(input)) return { ok: false, error: { form: 'Expected an object' } }
  const output: FormValues = {}
  const errors: Record<string, string> = {}
  const seen = new Set<string>()
  for (const field of fields) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(field.key) || ['__proto__', 'constructor', 'prototype'].includes(field.key) || seen.has(field.key)) throw new TypeError('Invalid or duplicate field key')
    seen.add(field.key)
    const value = input[field.key]
    if (field.kind === 'text') {
      if (typeof value !== 'string' || (field.required && !value.trim())) errors[field.key] = 'Invalid text'
      else output[field.key] = value.trim()
    } else {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < field.minimum) errors[field.key] = 'Invalid number'
      else output[field.key] = value
    }
  }
  return Object.keys(errors).length ? { ok: false, error: errors } : { ok: true, value: output }
}
