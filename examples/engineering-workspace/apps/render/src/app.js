import { createSSRApp, h, ref } from 'vue'
export function createPageApp(initial) {
  return createSSRApp({
    setup() {
      const count = ref(initial.count)
      return () => h('main', [h('h1', initial.title), h('p', `初始资料：${initial.source}`), h('button', { onClick: () => { count.value += 1 } }, `计数 ${count.value}`)])
    },
  })
}
