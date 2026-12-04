import assert from 'node:assert/strict'
const permissions = { viewer: ['view'], editor: ['view', 'edit'], admin: ['view', 'edit', 'manage'] }
function can(role, action) { return permissions[role]?.includes(action) ?? false }
assert.equal(can('viewer', 'edit'), false)
assert.equal(can('admin', 'manage'), true)
assert.equal(can('unknown', 'view'), false)
console.log({ viewerEdit: can('viewer', 'edit'), adminManage: can('admin', 'manage') })
