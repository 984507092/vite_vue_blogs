import { defineConfig } from 'vite'
export default defineConfig({
  build: {
    manifest: true,
    sourcemap: true,
    rollupOptions: { output: { manualChunks: { qiankun: ['qiankun'] } } },
  },
})
