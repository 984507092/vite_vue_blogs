import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { loadConfig } from './config.js';
import type { AppConfig } from './config.js';
import { ApiExceptionFilter, ResponseInterceptor } from './http.js';

export async function createApplication(options: Partial<AppConfig> & { logger?: false } = {}) {
  const { logger, ...overrides } = options;
  const config = loadConfig(overrides);
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(config), { logger, bodyParser: false, abortOnError: false });
  app.useBodyParser('json', { limit: '32kb' });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true }));
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();
  const document = new DocumentBuilder().setTitle('个人知识库 API').setVersion('1.0.0').addBearerAuth().build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, document));
  return app;
}
