export type Role = 'viewer' | 'editor' | 'admin'
export type Permission = 'dashboard:view' | 'forms:view' | 'forms:edit' | 'workflow:view' | 'workflow:edit' | 'users:manage'

const rolePermissions: Record<Role, Permission[]> = {
  viewer: ['dashboard:view', 'forms:view', 'workflow:view'],
  editor: ['dashboard:view', 'forms:view', 'forms:edit', 'workflow:view', 'workflow:edit'],
  admin: ['dashboard:view', 'forms:view', 'forms:edit', 'workflow:view', 'workflow:edit', 'users:manage'],
}

export function permissionsFor(role: Role): Permission[] {
  return [...rolePermissions[role]]
}

export function can(role: Role, permission: Permission): boolean {
  return rolePermissions[role].includes(permission)
}
