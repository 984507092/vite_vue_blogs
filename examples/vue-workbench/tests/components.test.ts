import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import { describe, expect, it } from 'vitest'
import DynamicForm from '../src/components/DynamicForm.vue'
import { createWorkbenchRouter, synchronizeAdminRoute } from '../src/router'
import { useSessionStore } from '../src/stores/session'

describe('dynamic form interaction', () => {
  it('shows required errors then emits valid values', async () => {
    const wrapper = mount(DynamicForm, { props: { fields: [{ id: 'name', label: '姓名', type: 'text', required: true }] } })
    await wrapper.get('form').trigger('submit')
    expect(wrapper.text()).toContain('姓名不能为空')
    expect(wrapper.emitted('submit')).toBeUndefined()
    await wrapper.get('input').setValue('Alice')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')?.[0]).toEqual([{ name: 'Alice' }])
  })
})

describe('dynamic route lifecycle', () => {
  it('registers admin for admin and removes it after role downgrade', async () => {
    const pinia = createPinia()
    const session = useSessionStore(pinia)
    const router = createWorkbenchRouter(pinia, createMemoryHistory())
    expect(router.hasRoute('admin')).toBe(false)
    session.setRole('admin')
    synchronizeAdminRoute(router, pinia)
    await router.push('/admin')
    expect(router.currentRoute.value.name).toBe('admin')
    session.setRole('viewer')
    synchronizeAdminRoute(router, pinia)
    await router.push('/admin')
    expect(router.hasRoute('admin')).toBe(false)
    expect(router.currentRoute.value.name).toBe('forbidden')
  })
})
