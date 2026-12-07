import 'reflect-metadata';
import { Body, Catch, Controller, Get, Post, Param, Req, Res, Headers, HttpCode, Inject, Injectable, Module, SetMetadata, ValidationPipe, HttpException, type ArgumentsHost, type CanActivate, type ExecutionContext, type ExceptionFilter } from '@nestjs/common';
import { NestFactory, Reflector, APP_GUARD } from '@nestjs/core';
import { IsArray, ArrayMinSize, ArrayMaxSize, IsInt, Min, Max, IsString, Matches, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { AuthController, AuthService, LOGIN } from './auth';
const { verifyBearer, assertPermission, secretValue } = require('../shared/auth.cjs');
const { AppError, publicError, fail } = require('../shared/errors.cjs');
const { createDomain } = require('../shared/domain.cjs');
const { readJson } = require('../shared/body.cjs');
const { createLoginService } = require('../shared/login.cjs');
type Principal = { sub: string; tenantId: string; role: string; permissions: string[] };
type ScopedRequest = Request & { principal: Principal };
type Domain = {
  resolvePrincipal(sub: string, tenantId: unknown): Principal;
  seedCredentials(password: string): void;
  getCredential(username: string): unknown;
  create(principal: Principal, body: unknown, key: unknown): unknown;
  createWithOutcome(principal: Principal, body: unknown, key: unknown): { order: unknown; replayed: boolean };
  list(principal: Principal, query: unknown): unknown;
  get(principal: Principal, id: string): unknown;
  command(principal: Principal, id: string, action: string, version: number): unknown;
  close(): void;
};
export type ApplicationOptions = { domain: Domain; secret: string; learningLoginPassword?: string; logger?: (record: { requestId: string; method: string; status: number; durationMs: number }) => void };
const DOMAIN = 'ORDERS_DOMAIN', SECRET = 'TOKEN_SECRET', PUBLIC = 'public', PERMISSION = 'permission';
const Public = () => SetMetadata(PUBLIC, true);
const Permission = (value: string) => SetMetadata(PERMISSION, value);
class ItemDto {
  @IsString() @Matches(/^[a-zA-Z0-9_-]{1,64}$/) skuId!: string;
  @IsInt() @Min(1) @Max(100) quantity!: number;
}
class CreateOrderDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => ItemDto) items!: ItemDto[];
}
class CommandDto { @IsInt() @Min(1) @Max(Number.MAX_SAFE_INTEGER) expectedVersion!: number; }
@Injectable()
class AuthenticationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, @Inject(SECRET) private readonly secret: string, @Inject(DOMAIN) private readonly domain: Domain) {}
  canActivate(context: ExecutionContext): boolean {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, [context.getHandler(), context.getClass()])) return true;
    const req = context.switchToHttp().getRequest<ScopedRequest>();
    req.principal = this.domain.resolvePrincipal(verifyBearer(req.headers.authorization, this.secret), req.headers['x-tenant-id']);
    return true;
  }
}
@Injectable()
class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, [context.getHandler(), context.getClass()])) return true;
    const permission = this.reflector.getAllAndOverride<string>(PERMISSION, [context.getHandler(), context.getClass()]);
    if (!permission) fail(403, 'FORBIDDEN', 'Route permission is not configured');
    assertPermission(context.switchToHttp().getRequest<ScopedRequest>().principal, permission);
    return true;
  }
}
// Deliberately after authentication/permission, before parameter pipes.
// bodyParser:false prevents Express from consuming the stream before these guards.
@Injectable()
class JsonBodyGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<ScopedRequest>();
    if (['POST', 'PUT', 'PATCH'].includes(req.method)) req.body = await readJson(req);
    return true;
  }
}
@Injectable()
class OrdersService {
  constructor(@Inject(DOMAIN) private readonly domain: Domain) {}
  create(p: Principal, body: CreateOrderDto, key: string | undefined) { return this.domain.createWithOutcome(p, body, key); }
  list(p: Principal, query: unknown) { return this.domain.list(p, query); }
  get(p: Principal, id: string) { return this.domain.get(p, id); }
  command(p: Principal, id: string, action: string, body: CommandDto) { return this.domain.command(p, id, action, body.expectedVersion); }
}
@Controller('api/v1/orders')
class OrdersController {
  constructor(private readonly service: OrdersService) {}
  @Get() @Permission('orders:read')
  list(@Req() req: ScopedRequest) { return { data: this.service.list(req.principal, req.query) }; }
  @Post() @Permission('orders:create')
  create(@Req() req: ScopedRequest, @Body() body: CreateOrderDto, @Res({ passthrough: true }) response: Response, @Headers('idempotency-key') key?: string) {
    const result = this.service.create(req.principal, body, key);
    response.status(result.replayed ? 200 : 201);
    return { data: result.order };
  }
  @Get(':id') @Permission('orders:read')
  get(@Req() req: ScopedRequest, @Param('id') id: string) { return { data: this.service.get(req.principal, id) }; }
  @Post(':id/cancel') @HttpCode(200) @Permission('orders:cancel')
  cancel(@Req() req: ScopedRequest, @Param('id') id: string, @Body() body: CommandDto) { return { data: this.service.command(req.principal, id, 'cancel', body) }; }
  @Post(':id/ship') @HttpCode(200) @Permission('orders:ship')
  ship(@Req() req: ScopedRequest, @Param('id') id: string, @Body() body: CommandDto) { return { data: this.service.command(req.principal, id, 'ship', body) }; }
  @Post(':id/receive') @HttpCode(200) @Permission('orders:receive')
  receive(@Req() req: ScopedRequest, @Param('id') id: string, @Body() body: CommandDto) { return { data: this.service.command(req.principal, id, 'receive', body) }; }
}
@Controller()
class HealthController { @Get('health') @Public() health() { return { data: { status: 'ok', implementation: 'nest' } }; } }
@Catch()
class ApiFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    let result;
    if (error instanceof AppError) result = publicError(error);
    else if (error instanceof HttpException) {
      const status = error.getStatus();
      result = { status, body: { error: { code: status === 422 ? 'VALIDATION' : status === 404 ? 'NOT_FOUND' : 'HTTP_ERROR', message: status === 422 ? 'Input validation failed' : status === 404 ? 'Route not found' : 'Request rejected' } } };
    } else {
      const parser = error as { type?: string; status?: number };
      if (parser?.type === 'entity.too.large') result = { status: 413, body: { error: { code: 'BODY_LIMIT', message: 'JSON body exceeds 16 KiB' } } };
      else if (parser?.type === 'entity.parse.failed') result = { status: 422, body: { error: { code: 'VALIDATION', message: 'Malformed JSON' } } };
      else result = publicError(error);
    }
    host.switchToHttp().getResponse<Response>().status(result.status).json(result.body);
  }
}
@Module({})
class AppModule {}
export async function createApplication(options: ApplicationOptions) {
  secretValue(options.secret);
  const loginCore = createLoginService(options);
  const module = { module: AppModule, controllers: [OrdersController, HealthController, AuthController], providers: [
    { provide: LOGIN, useValue: loginCore }, AuthService,
    { provide: DOMAIN, useValue: options.domain }, { provide: SECRET, useValue: options.secret }, OrdersService,
    { provide: APP_GUARD, useClass: AuthenticationGuard }, { provide: APP_GUARD, useClass: PermissionGuard }, { provide: APP_GUARD, useClass: JsonBodyGuard }
  ] };
  const app = await NestFactory.create(module, { logger: false, bodyParser: false });
  app.use((req: Request, res: Response, next: () => void) => {
    const requestId = randomUUID(), started = Date.now();
    res.setHeader('cache-control', 'no-store');
    res.setHeader('x-request-id', requestId);
    res.on('finish', () => options.logger?.({ requestId, method: req.method, status: res.statusCode, durationMs: Date.now() - started }));
    next();
  });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true, errorHttpStatusCode: 422, transformOptions: { enableImplicitConversion: false } }));
  app.useGlobalFilters(new ApiFilter());
  await app.init();
  const server = app.getHttpServer();
  server.requestTimeout = 15000; server.headersTimeout = 10000; server.keepAliveTimeout = 5000;
  return app;
}
export { createDomain };
