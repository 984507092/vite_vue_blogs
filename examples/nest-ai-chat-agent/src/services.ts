import { timingSafeEqual } from 'node:crypto';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext, OnModuleDestroy } from '@nestjs/common';
import { AgentRunner, ChatEngine, HistoryStore, NoteTools, sampleNotes } from './core.js';
import { MODEL, SETTINGS } from './contracts.js';
import type { ModelContract, Settings, UserRequest } from './contracts.js';
import { ChatDto } from './dto.js';

@Injectable()
export class ModelProvider {
  constructor(@Inject(MODEL) readonly model: ModelContract) {}
}

@Injectable()
export class AppTokenGuard implements CanActivate {
  constructor(@Inject(SETTINGS) private readonly settings: Settings) {}
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<UserRequest>();
    const actual = Buffer.from(/^Bearer ([^\s]+)$/.exec(request.headers.authorization ?? '')?.[1] ?? '');
    for (const [identifier, token] of Object.entries(this.settings.tokens)) {
      const expected = Buffer.from(token);
      if (actual.length === expected.length && timingSafeEqual(actual, expected)) { request.user = { id: identifier }; return true; }
    }
    throw new UnauthorizedException('缺少或无效的应用凭证');
  }
}

@Injectable()
export class RequestLifetime implements OnModuleDestroy {
  private readonly controllers = new Set<AbortController>();
  open(timeoutMs: number) {
    const cancellation = new AbortController();
    this.controllers.add(cancellation);
    return { signal: AbortSignal.any([cancellation.signal, AbortSignal.timeout(timeoutMs)]), cancel: () => cancellation.abort(new Error('Client disconnected')), release: () => this.controllers.delete(cancellation) };
  }
  onModuleDestroy() { for (const controller of this.controllers) controller.abort(new Error('Server shutting down')); }
}

@Injectable()
export class ChatService {
  private readonly engine: ChatEngine;
  constructor(provider: ModelProvider, @Inject(SETTINGS) settings: Settings) {
    this.engine = new ChatEngine(provider.model, new HistoryStore(), { contextBytes: settings.contextBytes });
  }
  open(ownerId: string, input: ChatDto) { return this.engine.open(ownerId, input); }
  stream(turn: ReturnType<ChatEngine['open']>, signal: AbortSignal) { return this.engine.stream(turn, signal); }
}

@Injectable()
export class ToolsService extends NoteTools {
  constructor() { super(sampleNotes); }
}

@Injectable()
export class AgentService {
  private readonly runner: AgentRunner;
  constructor(provider: ModelProvider, tools: ToolsService, @Inject(SETTINGS) settings: Settings) {
    this.runner = new AgentRunner(provider.model, tools, { maxSteps: settings.maxSteps, contextBytes: settings.contextBytes });
  }
  run(ownerId: string, question: string, signal: AbortSignal) { return this.runner.run(ownerId, question, signal); }
}
