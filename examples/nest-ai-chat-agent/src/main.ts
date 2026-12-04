import { createApplication } from './bootstrap.js';
import { loadSettings } from './core.js';

const settings = loadSettings();
const app = await createApplication({ settings });
await app.listen(settings.port, settings.host);
console.log(`Nest AI Chat/Agent 教学服务 ${await app.getUrl()}（${process.env.MODEL_PROVIDER ?? 'fake'}）`);
