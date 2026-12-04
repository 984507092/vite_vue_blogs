import 'reflect-metadata'
import {
  Body, Controller, Get, Inject, Injectable, Module, NotFoundException,
  Param, ParseIntPipe, Post, SetMetadata, UseGuards, ValidationPipe,
  createParamDecorator, InternalServerErrorException,
} from '@nestjs/common'
import type { CanActivate, DynamicModule, ExecutionContext, INestApplication } from '@nestjs/common'
import { NestFactory, Reflector } from '@nestjs/core'
import { ExpressAdapter } from '@nestjs/platform-express'
import { FastifyAdapter } from '@nestjs/platform-fastify'
import { Transform } from 'class-transformer'
import { IsString, Length } from 'class-validator'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

export const REPOSITORY = Symbol('REPOSITORY')
const OPTIONS = Symbol('OPTIONS')
const ADAPTER = Symbol('ADAPTER')
const ROUTE_LABEL = 'lab:route-label'
export const definitionEvents: string[] = []

export function LessonRoute(label: string): MethodDecorator {
  definitionEvents.push(`factory:${label}`)
  return SetMetadata(ROUTE_LABEL, label)
}

interface Note { id: number; title: string }
export interface NotesRepository {
  ready: boolean
  list(): Note[]
  add(title: string): Note
}

export class MemoryNotesRepository implements NotesRepository {
  readonly ready = true
  private readonly notes: Note[]
  constructor(seed: string) { this.notes = [{ id: 1, title: seed }] }
  list() { return this.notes.map(note => ({ ...note })) }
  add(title: string) {
    const note = { id: this.notes.length + 1, title }
    this.notes.push(note)
    return { ...note }
  }
}

@Injectable()
export class ClockService {
  readonly id = randomUUID()
}

@Module({ providers: [ClockService], exports: [ClockService] })
export class SharedModule {}

@Injectable()
export class NotesService {
  constructor(@Inject(REPOSITORY) private readonly repository: NotesRepository) {}
  list() { return { ready: this.repository.ready, items: this.repository.list() } }
  read(id: number) {
    const note = this.repository.list().find(item => item.id === id)
    if (!note) throw new NotFoundException('note_not_found')
    return note
  }
  add(title: string) { return this.repository.add(title) }
}

export class CreateNoteDto {
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 80)
  title!: string
}

interface LessonContextValue { label: string; execution: string[] }
interface LabRequest { lessonContext?: LessonContextValue }

@Injectable()
class LabelGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext) {
    const label = this.reflector.get<string>(ROUTE_LABEL, context.getHandler()) ?? 'unlabelled'
    context.switchToHttp().getRequest<LabRequest>().lessonContext = { label, execution: ['guard'] }
    return true
  }
}

const LessonContext = createParamDecorator((_data: unknown, context: ExecutionContext): LessonContextValue => {
  const value = context.switchToHttp().getRequest<LabRequest>().lessonContext
  if (!value) throw new InternalServerErrorException('lesson_context_missing')
  return value
})

@Controller('notes')
export class NotesController {
  constructor(private readonly service: NotesService, private readonly clock: ClockService) {}
  @Get()
  list() { return this.service.list() }
  @Get('clock')
  clockIdentity() { return { id: this.clock.id } }
  @Get('context')
  @LessonRoute('notes.read')
  @UseGuards(LabelGuard)
  context(@LessonContext() context: LessonContextValue) {
    context.execution.push('handler')
    return { ...context, factoryCalls: definitionEvents.filter(value => value === 'factory:notes.read').length }
  }
  @Get(':id')
  read(@Param('id', ParseIntPipe) id: number) { return this.service.read(id) }
  @Post()
  add(@Body() dto: CreateNoteDto) { return this.service.add(dto.title) }
}

@Module({})
export class FeatureModule {
  static register(seed: string): DynamicModule {
    return {
      module: FeatureModule,
      imports: [SharedModule],
      controllers: [NotesController],
      providers: [
        { provide: OPTIONS, useValue: { seed } },
        {
          provide: REPOSITORY,
          inject: [OPTIONS],
          useFactory: async (options: { seed: string }): Promise<NotesRepository> => {
            await delay(2)
            return new MemoryNotesRepository(options.seed)
          },
        },
        NotesService, LabelGuard,
      ],
      exports: [NotesService],
    }
  }
}

@Controller('audit')
class AuditController {
  constructor(private readonly clock: ClockService) {}
  @Get('clock')
  clockIdentity() { return { id: this.clock.id } }
}

@Module({ imports: [SharedModule], controllers: [AuditController] })
class AuditModule {}

@Controller('health')
class HealthController {
  constructor(@Inject(ADAPTER) private readonly adapter: string) {}
  @Get()
  read() { return { ok: true, adapter: this.adapter } }
}

export async function createNestApp(adapter: 'express' | 'fastify'): Promise<INestApplication> {
  @Module({
    imports: [FeatureModule.register('seed'), AuditModule],
    controllers: [HealthController],
    providers: [{ provide: ADAPTER, useValue: adapter }],
  })
  class AppModule {}
  const platform = adapter === 'express' ? new ExpressAdapter() : new FastifyAdapter({ logger: false, bodyLimit: 1024 })
  const app = await NestFactory.create(AppModule, platform, { logger: false, abortOnError: false })
  app.setGlobalPrefix('api')
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
  await app.init()
  return app
}

export async function inspectMissingExport(): Promise<void> {
  @Injectable()
  class HiddenClock {}
  @Module({ providers: [HiddenClock] })
  class HiddenModule {}
  @Injectable()
  class MissingExportConsumer { constructor(readonly clock: HiddenClock) {} }
  @Module({ imports: [HiddenModule], providers: [MissingExportConsumer] })
  class BrokenModule {}
  const context = await NestFactory.createApplicationContext(BrokenModule, { logger: false, abortOnError: false })
  await context.close()
}
