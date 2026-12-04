import 'reflect-metadata'
import { Injectable, Module } from '@nestjs/common'
import type { INestApplicationContext, OnModuleDestroy } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { EventEmitterModule, EventEmitterReadinessWatcher, OnEvent } from '@nestjs/event-emitter'
import { setTimeout as delay } from 'node:timers/promises'

@Injectable()
export class EventObservations {
  readonly created: string[] = []
  readonly completed: string[] = []
}

@Injectable()
export class EventWork implements OnModuleDestroy {
  stopping = false
  private readonly tasks = new Map<Promise<unknown>, AbortController>()
  get active() { return this.tasks.size }
  run<Value>(task: (signal: AbortSignal) => Promise<Value>): Promise<Value> {
    if (this.stopping) return Promise.reject(new Error('event_work_stopping'))
    const controller = new AbortController()
    const promise = Promise.resolve().then(() => {
      controller.signal.throwIfAborted()
      return task(controller.signal)
    })
    this.tasks.set(promise, controller)
    void promise.then(() => { this.tasks.delete(promise) }, () => { this.tasks.delete(promise) })
    return promise
  }
  async onModuleDestroy() {
    this.stopping = true
    const pending = [...this.tasks.keys()]
    for (const controller of this.tasks.values()) controller.abort(new DOMException('Application closing', 'AbortError'))
    await Promise.allSettled(pending)
  }
}

interface CreatedEvent { id: string }
interface WaitEvent extends CreatedEvent { gate: Promise<void>; finished?: () => void }
interface SlowEvent extends CreatedEvent { entered: () => void }

@Injectable()
class CourseEventListeners {
  constructor(private readonly observations: EventObservations, private readonly work: EventWork) {}
  @OnEvent('lesson.created')
  created(event: CreatedEvent) { this.observations.created.push(event.id) }
  @OnEvent('lesson.wait', { suppressErrors: false })
  async wait(event: WaitEvent) {
    await event.gate
    this.observations.completed.push(event.id)
    event.finished?.()
    return `stored:${event.id}`
  }
  @OnEvent('lesson.failure', { suppressErrors: false })
  async failure(): Promise<never> {
    await Promise.resolve()
    throw new Error('listener_failed')
  }
  @OnEvent('lesson.suppressed')
  async suppressed(): Promise<never> { throw new Error('default_suppressed_failure') }
  @OnEvent('lesson.multiple', { suppressErrors: false })
  async firstListener(event: WaitEvent) { return this.wait(event) }
  @OnEvent('lesson.multiple', { suppressErrors: false })
  async secondListener(): Promise<never> { throw new Error('second_listener_failed') }
  @OnEvent('lesson.slow', { suppressErrors: false })
  slow(event: SlowEvent) {
    return this.work.run(async signal => {
      event.entered()
      await delay(10_000, undefined, { signal })
      this.observations.completed.push(event.id)
      return `stored:${event.id}`
    })
  }
}

export async function createEventApp(): Promise<INestApplicationContext> {
  @Module({
    imports: [EventEmitterModule.forRoot()],
    providers: [EventObservations, EventWork, CourseEventListeners],
  })
  class EventApplicationModule {}
  const app = await NestFactory.createApplicationContext(EventApplicationModule, { logger: false, abortOnError: false })
  await app.get(EventEmitterReadinessWatcher).waitUntilReady()
  return app
}
