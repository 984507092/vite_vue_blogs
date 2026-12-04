import { createAiServer } from './app.js';
import { createModel, loadSettings } from './core.js';

const settings = loadSettings();
const { server, cancelAll } = createAiServer({ model: createModel(), settings });
server.listen(settings.port, settings.host, () => console.log(`AI教学服务 http://${settings.host}:${settings.port}（${process.env.MODEL_PROVIDER ?? 'fake'}）`));
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  if (stopping) return; stopping = true; cancelAll();
  const deadline = setTimeout(() => { server.closeAllConnections(); process.exitCode = 1; }, 5000); deadline.unref();
  server.close(() => clearTimeout(deadline));
});
