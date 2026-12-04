import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { can, permissionsFor } from '../domain/permissions'
import type { Permission, Role } from '../domain/permissions'

export const useSessionStore = defineStore('session', () => {
  const role = ref<Role>('viewer')
  const permissions = computed(() => permissionsFor(role.value))
  function allows(permission: Permission) { return can(role.value, permission) }
  function setRole(value: Role) { role.value = value }
  return { role, permissions, allows, setRole }
})
