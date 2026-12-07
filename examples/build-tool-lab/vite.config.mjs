import { defineConfig } from 'vite';
export function coursePlugin() {
  const publicId = 'virtual:course';
  const internalId = '\0' + publicId;
  return {
    name: 'course-virtual-module',
    resolveId(id) { if (id === publicId) return internalId; },
    load(id) { if (id === internalId) return 'export const name = "工程化课程";'; },
    configureServer(server) {
      server.middlewares.use('/__lab/health', (request, response) => {
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        response.end(JSON.stringify({ status: 'ok', mode: 'development' }));
      });
    },
  };
}
export default defineConfig({
  plugins: [coursePlugin()],
  build: { outDir: 'dist/vite', sourcemap: true },
});
