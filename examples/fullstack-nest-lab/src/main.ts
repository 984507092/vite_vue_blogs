import { createApplication } from './app';
import { readConfig } from './config';

async function main() {
  const config = readConfig(process.env);
  const app = await createApplication(process.env);
  app.enableShutdownHooks();
  try {
    await app.listen(config.port, '127.0.0.1');
    console.log(`WorkspaceHub teaching API: http://127.0.0.1:${config.port}/api`);
  } catch (error) {
    await app.close();
    throw error;
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Startup failed.');
  process.exitCode = 1;
});
