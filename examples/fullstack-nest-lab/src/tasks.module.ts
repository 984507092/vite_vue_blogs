import { BadRequestException, Body, Controller, DynamicModule, Get, Headers, Injectable, Module, Param, Patch, Post, Req, Res, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Response } from 'express';
import { Actor, ActorRequest, BearerAuthGuard } from './auth';
import { LAB_CONFIG, LabConfig } from './config';
import { CreateTaskDto, UpdateTaskDto } from './tasks.dto';
import { TasksRepository } from './tasks.repository';

@Module({})
class RuntimeModule {
  static register(config: LabConfig): DynamicModule {
    return {
      module: RuntimeModule,
      providers: [{ provide: LAB_CONFIG, useValue: config }, TasksRepository, BearerAuthGuard],
      exports: [LAB_CONFIG, TasksRepository, BearerAuthGuard],
    };
  }
}

@Injectable()
class TasksService {
  constructor(private readonly repository: TasksRepository) {}

  list(owner: Actor) { return this.repository.list(owner); }

  create(owner: Actor, key: string | undefined, input: CreateTaskDto) {
    if (!key || !/^[A-Za-z0-9._:-]{1,128}$/.test(key)) {
      throw new BadRequestException('Idempotency-Key must contain 1..128 letters, digits, dots, underscores, colons or hyphens.');
    }
    const fingerprint = createHash('sha256').update(JSON.stringify({ body: input.body, status: input.status, title: input.title })).digest('hex');
    return this.repository.create(owner, key, fingerprint, input);
  }

  update(owner: Actor, id: string, input: UpdateTaskDto) { return this.repository.update(owner, id, input); }
}

@Controller('tasks')
@UseGuards(BearerAuthGuard)
class TasksController {
  constructor(private readonly service: TasksService) {}

  @Get()
  list(@Req() request: ActorRequest) { return { tasks: this.service.list(request.actor) }; }

  @Post()
  create(@Req() request: ActorRequest, @Headers('idempotency-key') key: string | undefined,
    @Body() input: CreateTaskDto, @Res({ passthrough: true }) response: Response) {
    const result = this.service.create(request.actor, key, input);
    response.status(result.replayed ? 200 : 201);
    return { task: result.task };
  }

  @Patch(':id')
  update(@Req() request: ActorRequest, @Param('id') id: string, @Body() input: UpdateTaskDto) {
    return { task: this.service.update(request.actor, id, input) };
  }
}

@Controller('health')
class HealthController {
  constructor(private readonly repository: TasksRepository) {}

  @Get('live')
  live() { return { status: 'ok' }; }

  @Get('ready')
  ready() {
    try {
      if (this.repository.ready()) return { status: 'ready' };
    } catch { /* An unavailable database must not expose its details. */ }
    throw new ServiceUnavailableException('Database is not ready.');
  }
}

@Module({})
export class TasksModule {
  static register(config: LabConfig): DynamicModule {
    return {
      module: TasksModule,
      imports: [RuntimeModule.register(config)],
      controllers: [TasksController, HealthController],
      providers: [TasksService],
    };
  }
}
