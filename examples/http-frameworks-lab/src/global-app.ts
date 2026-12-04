import 'reflect-metadata'
import {
  BadRequestException, Body, Catch, Controller, ForbiddenException, Get,
  Global, HttpException, Injectable, Module, Post, SetMetadata, UnauthorizedException,
} from '@nestjs/common'
import type {
  ArgumentMetadata, ArgumentsHost, CallHandler, CanActivate, ExceptionFilter,
  ExecutionContext, INestApplication, NestInterceptor, PipeTransform, Provider,
} from '@nestjs/common'
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE, HttpAdapterHost, NestFactory, Reflector } from '@nestjs/core'
import { randomBytes, randomUUID } from 'node:crypto'
import { finalize, map } from 'rxjs'
import type { Observable } from 'rxjs'

export type GlobalRegistration = 'module' | 'imperative'

@Injectable()
export class GlobalSettings {
  readonly id = randomUUID()
  readonly titleLimit = 24
}

interface Principal { id: string; role: 'reader' | 'admin' }

@Injectable()
export class TeachingAccessPolicy {
  private readonly tokens = new Map<'reader' | 'admin', string>([
    ['reader', randomBytes(24).toString('hex')],
    ['admin', randomBytes(24).toString('hex')],
  ])
  credentialFor(role: 'reader' | 'admin'): string { return this.tokens.get(role)! }
  verify(header: unknown): Principal | null {
    if (typeof header !== 'string' || !header.startsWith('Bearer ')) return null
    const token = header.slice(7)
    for (const [role, expected] of this.tokens) if (token === expected) return { id: `teaching-${role}`, role }
    return null
  }
}

@Injectable()
export class GlobalExecutionState {
  handlerCalls = 0
  interceptorStarted = 0
  interceptorFinished = 0
}

@Global()
@Module({
  providers: [GlobalSettings, TeachingAccessPolicy, GlobalExecutionState],
  exports: [GlobalSettings, TeachingAccessPolicy, GlobalExecutionState],
})
export class GlobalInfrastructureModule {}

const PUBLIC_ROUTE = 'lab:public'
const REQUIRED_ROLE = 'lab:required-role'
const Public = () => SetMetadata(PUBLIC_ROUTE, true)
const AdminOnly = () => SetMetadata(REQUIRED_ROLE, 'admin')

interface GlobalRequest {
  headers: Record<string, string | string[] | undefined>
  principal?: Principal
}

@Injectable()
export class CredentialGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly policy: TeachingAccessPolicy) {}
  canActivate(context: ExecutionContext) {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [context.getHandler(), context.getClass()])) return true
    const request = context.switchToHttp().getRequest<GlobalRequest>()
    const principal = this.policy.verify(request.headers.authorization)
    if (!principal) throw new UnauthorizedException('authentication_required')
    request.principal = principal
    const role = this.reflector.getAllAndOverride<string>(REQUIRED_ROLE, [context.getHandler(), context.getClass()])
    if (role && principal.role !== role) throw new ForbiddenException('forbidden')
    return true
  }
}

export class GlobalNoteDto { title!: string }

@Injectable()
export class ConfiguredTitlePipe implements PipeTransform {
  constructor(private readonly settings: GlobalSettings) {}
  transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type !== 'body' || metadata.metatype !== GlobalNoteDto) return value
    if (!value || typeof value !== 'object' || Array.isArray(value)
      || Object.keys(value).some(key => key !== 'title')
      || !('title' in value) || typeof value.title !== 'string') throw new BadRequestException('invalid_title')
    const title = value.title.trim()
    if (!title || title.length > this.settings.titleLimit) throw new BadRequestException('invalid_title')
    return { title }
  }
}

@Catch()
@Injectable()
export class PublicErrorFilter implements ExceptionFilter {
  constructor(private readonly adapters: HttpAdapterHost, private readonly settings: GlobalSettings) {}
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<unknown>()
    const adapter = this.adapters.httpAdapter
    if (adapter.isHeadersSent(response)) { adapter.end(response); return }
    const status = error instanceof HttpException ? error.getStatus() : 500
    const codes: Record<number, string> = {
      400: 'invalid_input', 401: 'authentication_required', 403: 'forbidden', 404: 'not_found',
    }
    adapter.reply(response, { error: codes[status] ?? 'internal_error', applicationId: this.settings.id }, status)
  }
}

@Injectable()
export class EnvelopeInterceptor implements NestInterceptor {
  constructor(private readonly settings: GlobalSettings, private readonly state: GlobalExecutionState) {}
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    this.state.interceptorStarted += 1
    return next.handle().pipe(
      map(data => ({ data, applicationId: this.settings.id })),
      finalize(() => { this.state.interceptorFinished += 1 }),
    )
  }
}

@Controller('global')
class GlobalController {
  constructor(private readonly settings: GlobalSettings, private readonly state: GlobalExecutionState) {}
  @Public()
  @Get('health')
  health() { return { ok: true } }
  @Get('identity')
  identity() { return { id: this.settings.id } }
  @AdminOnly()
  @Get('admin')
  admin() { return { allowed: true } }
  @Get('fail')
  fail(): never { throw new Error('private_failure_detail') }
  @Post('notes')
  add(@Body() body: GlobalNoteDto) {
    this.state.handlerCalls += 1
    return { title: body.title }
  }
}

@Module({ controllers: [GlobalController] })
class FirstFeatureModule {}

@Controller('second')
class SecondController {
  constructor(private readonly settings: GlobalSettings) {}
  @Get('identity')
  identity() { return { id: this.settings.id } }
}

@Module({ controllers: [SecondController] })
class SecondFeatureModule {}

export async function createGlobalApp(mode: GlobalRegistration = 'module'): Promise<INestApplication> {
  const globalProviders: Provider[] = mode === 'module' ? [
    { provide: APP_PIPE, useExisting: ConfiguredTitlePipe },
    { provide: APP_GUARD, useExisting: CredentialGuard },
    { provide: APP_FILTER, useExisting: PublicErrorFilter },
    { provide: APP_INTERCEPTOR, useExisting: EnvelopeInterceptor },
  ] : []
  @Module({
    imports: [GlobalInfrastructureModule, FirstFeatureModule, SecondFeatureModule],
    providers: [ConfiguredTitlePipe, CredentialGuard, PublicErrorFilter, EnvelopeInterceptor, ...globalProviders],
  })
  class GlobalApplicationModule {}
  const app = await NestFactory.create(GlobalApplicationModule, { logger: false, abortOnError: false })
  if (mode === 'imperative') {
    app.useGlobalPipes(app.get(ConfiguredTitlePipe))
    app.useGlobalGuards(app.get(CredentialGuard))
    app.useGlobalFilters(app.get(PublicErrorFilter))
    app.useGlobalInterceptors(app.get(EnvelopeInterceptor))
  }
  await app.init()
  return app
}

export async function inspectPrivateGlobalProvider(): Promise<void> {
  @Injectable()
  class PrivateGlobalDependency {}
  @Global()
  @Module({ providers: [PrivateGlobalDependency] })
  class PrivateGlobalModule {}
  @Injectable()
  class PrivateGlobalConsumer { constructor(readonly dependency: PrivateGlobalDependency) {} }
  @Module({ providers: [PrivateGlobalConsumer] })
  class ConsumerModule {}
  @Module({ imports: [PrivateGlobalModule, ConsumerModule] })
  class BrokenGlobalApplication {}
  const context = await NestFactory.createApplicationContext(BrokenGlobalApplication, { logger: false, abortOnError: false })
  await context.close()
}
