import { describe, expect, it } from 'vitest'
import { can, permissionsFor } from '../src/domain/permissions'
import { validateSchema, validateValues } from '../src/domain/forms'
import { initialWorkflow, runWorkflow, validateWorkflow } from '../src/domain/workflow'

describe('permissions', () => {
  it('viewer cannot edit and admin can manage users', () => {
    expect(can('viewer', 'forms:edit')).toBe(false)
    expect(can('admin', 'users:manage')).toBe(true)
    expect(permissionsFor('editor')).not.toContain('users:manage')
  })
})

describe('dynamic form contract', () => {
  it('rejects duplicate IDs and unsupported executable field kinds', () => {
    expect(validateSchema([{ id: 'a', label: 'A', type: 'text', required: true }, { id: 'a', label: 'B', type: 'text', required: false }])).not.toEqual([])
    expect(validateSchema([{ id: 'x', label: 'X', type: 'script', required: false }])).not.toEqual([])
  })
  it('checks required and finite numeric values', () => {
    const fields = [{ id: 'name', label: '姓名', type: 'text' as const, required: true }, { id: 'age', label: '年龄', type: 'number' as const, required: true }]
    expect(validateValues(fields, { name: '', age: 'no' })).toHaveProperty('name')
    expect(validateValues(fields, { name: 'Alice', age: 18 })).toEqual({})
    expect(validateValues(fields, { name: 'Alice', age: Infinity })).toHaveProperty('age')
  })
})

describe('workflow', () => {
  it('takes explicit approval branch and records execution path', () => {
    const approved = runWorkflow(initialWorkflow(), { approved: true })
    const rejected = runWorkflow(initialWorkflow(), { approved: false })
    expect(approved.path).toEqual(['start', 'review', 'decision', 'accepted'])
    expect(rejected.path.at(-1)).toBe('rejected')
  })
  it('rejects missing targets and cycles before execution', () => {
    const missing = initialWorkflow()
    missing.edges[0].to = 'missing'
    expect(validateWorkflow(missing)).not.toEqual([])
    const cyclic = initialWorkflow()
    cyclic.edges.push({ id: 'cycle', from: 'accepted', to: 'start' })
    expect(validateWorkflow(cyclic)).not.toEqual([])
    expect(() => runWorkflow(cyclic, { approved: true })).toThrow()
  })
})
