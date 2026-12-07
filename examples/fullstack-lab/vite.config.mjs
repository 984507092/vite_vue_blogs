import { defineConfig } from 'vite'
export default defineConfig({
  // 此精简实验使用字符串 template，显式启用包含模板编译器的 Vue 构建。
  resolve: { alias: { vue: 'vue/dist/vue.esm-bundler.js' } },
  define: { __VUE_OPTIONS_API__: true, __VUE_PROD_DEVTOOLS__: false, __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false },
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://127.0.0.1:3100' } },
})
