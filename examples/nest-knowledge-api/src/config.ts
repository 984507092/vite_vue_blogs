export interface AppConfig {
  host: string;
  port: number;
  databasePath: string;
  jwtSecret: string;
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const config = {
    host: process.env.HOST ?? '127.0.0.1',
    port: Number(process.env.PORT ?? 3200),
    databasePath: process.env.DATABASE_PATH ?? './data/knowledge.sqlite',
    jwtSecret: process.env.JWT_SECRET ?? '',
    ...overrides,
  };
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) throw new Error('PORT 必须是 1 到 65535 的整数');
  if (config.jwtSecret.length < 32) throw new Error('JWT_SECRET 至少需要 32 个字符，请生成随机值');
  if (!config.databasePath.trim()) throw new Error('DATABASE_PATH 不能为空');
  return config;
}
