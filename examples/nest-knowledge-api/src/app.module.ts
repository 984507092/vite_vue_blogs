import { Controller, Get, Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { AppConfig } from './config.js';
import { AuthController, AuthService, JwtAuthGuard } from './auth.js';
import { ArticlesController, ArticlesService } from './articles.js';
import { DatabaseService } from './database.js';

@Controller('health')
class HealthController {
  @Get()
  check() { return { status: 'ok' }; }
}

@Module({})
export class AppModule {
  static register(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [() => config] }),
        JwtModule.register({ secret: config.jwtSecret, signOptions: { expiresIn: '1h', algorithm: 'HS256' } }),
      ],
      controllers: [HealthController, AuthController, ArticlesController],
      providers: [DatabaseService, AuthService, JwtAuthGuard, ArticlesService],
    };
  }
}
