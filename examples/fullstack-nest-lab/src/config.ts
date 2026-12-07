import { resolve } from 'node:path';

export const LAB_CONFIG = Symbol('LAB_CONFIG');
export type LabConfig = {
  aliceToken: string;
  bobToken: string;
  databaseFile: string;
  port: number;
};

export function readConfig(env: NodeJS.ProcessEnv): LabConfig {
  const aliceToken = env.DEMO_TOKEN_ALICE;
  const bobToken = env.DEMO_TOKEN_BOB;
  if (!aliceToken || !bobToken || /\s/.test(aliceToken) || /\s/.test(bobToken)) {
    throw new Error('DEMO_TOKEN_ALICE and DEMO_TOKEN_BOB must be nonempty tokens without whitespace. See .env.example.');
  }
  if (aliceToken === bobToken) throw new Error('DEMO_TOKEN_ALICE and DEMO_TOKEN_BOB must be different.');
  const port = Number(env.PORT ?? '3201');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer from 1 to 65535.');
  return { aliceToken, bobToken, port, databaseFile: resolve(env.DATABASE_FILE ?? '.data/workspacehub.sqlite') };
}
