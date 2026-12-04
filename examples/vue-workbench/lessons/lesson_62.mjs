import assert from 'node:assert/strict'
const matrix = { viewer: ['dashboard:view'], editor: ['dashboard:view', 'forms:edit'], admin: ['dashboard:view', 'forms:edit', 'users:manage'] }
const can = (role, permission) => matrix[role]?.includes(permission) ?? false
assert.equal(can('viewer', 'forms:edit'), false)
assert.equal(can('admin', 'users:manage'), true)
assert.equal(can('editor', 'users:manage'), false)
console.log('RBAC teaching matrix passed; server authorization still required')
