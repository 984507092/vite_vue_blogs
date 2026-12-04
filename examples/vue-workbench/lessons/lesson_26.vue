<script setup lang="ts">
import { defineComponent, h, inject, provide, readonly, ref } from 'vue'
import type { InjectionKey, Ref } from 'vue'
const key: InjectionKey<{ count: Readonly<Ref<number>>; increment: () => void }> = Symbol('counter')
const count = ref(0)
provide(key, { count: readonly(count), increment: () => count.value++ })
const Child = defineComponent({ setup() { const service = inject(key); if (!service) throw new Error('缺少计数服务'); return () => h('button', { onClick: service.increment }, '深层计数 ' + service.count.value) } })
</script>
<template><Child /></template>
