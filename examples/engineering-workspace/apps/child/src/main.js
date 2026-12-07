import { createLifecycle } from './lifecycle.js'
const lifecycle = createLifecycle({ document, window, setInterval, clearInterval })
export const bootstrap = lifecycle.bootstrap
export const mount = lifecycle.mount
export const unmount = lifecycle.unmount
export const update = lifecycle.update
if (!window.__POWERED_BY_QIANKUN__) void lifecycle.mount({ title: '独立运行的子应用' })
