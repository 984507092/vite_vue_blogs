import 'reflect-metadata';
import { Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createModel, loadSettings } from './core.js';
import { MODEL, SETTINGS } from './contracts.js';
import type { Settings } from './contracts.js';
import { AiController, PublicController } from './controllers.js';
import { AgentService, AppTokenGuard, ChatService, ModelProvider, RequestLifetime, ToolsService } from './services.js';
import { ApiFilter } from './http.js';

export async function createApplication(options: { settings?: Settings; model?: unknown; logger?: false } = {}) {
  const settings = options.settings ?? loadSettings();
  @Module({
    controllers: [AiController, PublicController],
    providers: [
      { provide: SETTINGS, useValue: settings },
      { provide: MODEL, useValue: options.model ?? createModel() },
      ModelProvider, AppTokenGuard, RequestLifetime, ChatService, ToolsService, AgentService,
    ],
  })
  class AppModule {}
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: options.logger, bodyParser: false, abortOnError: false });
  app.useBodyParser('json', { limit: '16kb' });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true }));
  app.useGlobalFilters(new ApiFilter());
  app.enableShutdownHooks();
  return app;
}
