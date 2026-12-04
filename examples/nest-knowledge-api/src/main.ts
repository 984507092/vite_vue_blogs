import { createApplication } from './bootstrap.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = await createApplication(config);
await app.listen(config.port, config.host);
console.log(`知识库 API: ${await app.getUrl()}/api/health`);
console.log(`交互文档: ${await app.getUrl()}/docs`);
