import 'reflect-metadata'
import {
  Controller, Get, Injectable, InternalServerErrorException, Module,
  Req, Scope, UseGuards, createParamDecorator,
} from '@nestjs/common'
import type {
  CanActivate, ExecutionContext, INestApplication, MiddlewareConsumer,
  NestMiddleware, NestModule,
} from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { randomUUID } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'

interface LabRequest extends Request {
  labTraceId?: string
  labEvents?: string[]
}

@Injectable()
export class InstanceCounter {
  private readonly counts: Record<string, number> = {}
  next(label: string) {
    const count = (this.counts[label] ?? 0) + 1
    this.counts[label] = count
    return count
  }
  snapshot() { return { ...this.counts } }
}

@Injectable({ scope: Scope.DEFAULT })
export class SingletonProbe {
  readonly id: number
  constructor(counter: InstanceCounter) { this.id = counter.next('singleton') }
}

@Injectable({ scope: Scope.REQUEST })
export class RequestProbe {
  readonly id: number
  constructor(counter: InstanceCounter) { this.id = counter.next('request') }
}

@Injectable({ scope: Scope.TRANSIENT })
export class TransientProbe {
  readonly id: number
  constructor(counter: InstanceCounter) { this.id = counter.next('transient') }
}

@Injectable()
class ConsumerLeft {
  constructor(
    readonly singleton: SingletonProbe,
    readonly request: RequestProbe,
    readonly transient: TransientProbe,
    counter: InstanceCounter,
  ) { counter.next('consumerLeft') }
  transientId() { return this.transient.id }
}

@Injectable()
class ConsumerRight {
  constructor(
    readonly singleton: SingletonProbe,
    readonly request: RequestProbe,
    readonly transient: TransientProbe,
    counter: InstanceCounter,
  ) { counter.next('consumerRight') }
}

@Controller('singleton')
class SingletonController {
  private readonly instanceId: number
  constructor(private readonly singleton: SingletonProbe, private readonly counter: InstanceCounter) {
    this.instanceId = counter.next('singletonController')
  }
  @Get()
  read() { return { id: this.singleton.id, controller: this.instanceId, counts: this.counter.snapshot() } }
}

@Controller('scopes')
class ScopeController {
  private readonly instanceId: number
  constructor(
    private readonly left: ConsumerLeft,
    private readonly right: ConsumerRight,
    private readonly counter: InstanceCounter,
  ) { this.instanceId = counter.next('requestController') }
  @Get()
  read() {
    return {
      singleton: { left: this.left.singleton.id, right: this.right.singleton.id },
      request: { left: this.left.request.id, right: this.right.request.id },
      transient: {
        left: this.left.transientId(),
        right: this.right.transient.id,
        repeatedLeft: this.left.transientId(),
      },
      controller: this.instanceId,
      counts: this.counter.snapshot(),
    }
  }
}

@Injectable()
class TraceMiddleware implements NestMiddleware {
  use(request: LabRequest, response: Response, next: NextFunction) {
    request.labTraceId = randomUUID()
    request.labEvents = ['middleware']
    response.setHeader('x-lab-request-id', request.labTraceId)
    next()
  }
}

@Injectable()
class OrderGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<LabRequest>()
    request.labEvents ??= []
    request.labEvents.push('guard')
    return true
  }
}

const RequestTraceId = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const request = context.switchToHttp().getRequest<LabRequest>()
  if (typeof request.labTraceId !== 'string' || !request.labTraceId) {
    throw new InternalServerErrorException('trace_context_missing')
  }
  return request.labTraceId
})

@Controller('context')
class ContextController {
  @Get()
  @UseGuards(OrderGuard)
  read(@Req() request: LabRequest, @RequestTraceId() traceId: string) {
    request.labEvents ??= []
    request.labEvents.push('handler')
    return { traceId, events: [...request.labEvents] }
  }
}

export async function createLab(options: { middleware?: boolean } = {}): Promise<INestApplication> {
  @Module({
    controllers: [SingletonController, ScopeController, ContextController],
    providers: [
      InstanceCounter, SingletonProbe, RequestProbe, TransientProbe,
      ConsumerLeft, ConsumerRight, TraceMiddleware, OrderGuard,
    ],
  })
  class LabModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
      if (options.middleware !== false) {
        consumer.apply(TraceMiddleware).forRoutes(SingletonController, ScopeController, ContextController)
      }
    }
  }
  const app = await NestFactory.create(LabModule, { logger: false })
  await app.init()
  return app
}
