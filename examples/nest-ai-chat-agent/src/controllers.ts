import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Body, Controller, Get, HttpCode, Inject, Logger, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { AppError } from './core.js';
import { SETTINGS } from './contracts.js';
import type { Settings, UserRequest } from './contracts.js';
import { AgentDto, ChatDto } from './dto.js';
import { AgentService, AppTokenGuard, ChatService, ModelProvider, RequestLifetime } from './services.js';
import { publicError, writeEvent } from './http.js';

@Controller('api')
@UseGuards(AppTokenGuard)
export class AiController {
  private readonly logger = new Logger(AiController.name);
  constructor(private readonly chat: ChatService, private readonly agent: AgentService, private readonly lifetime: RequestLifetime, @Inject(SETTINGS) private readonly settings: Settings) {}

  @Post('chat')
  async stream(@Body() input: ChatDto, @Req() request: UserRequest, @Res() response: Response) {
    const turn = this.chat.open(request.user.id, input);
    const requestId = randomUUID(); const started = performance.now();
    const operation = this.lifetime.open(this.settings.timeoutMs);
    const disconnected = () => { if (!response.writableEnded) operation.cancel(); };
    response.on('close', disconnected);
    response.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no', 'x-request-id': requestId });
    response.flushHeaders();
    try {
      for await (const event of this.chat.stream(turn, operation.signal)) await writeEvent(response, event.type, event.data, operation.signal);
      response.end();
    } catch (error) {
      if (!response.destroyed && !response.writableEnded) response.end(`event: error\ndata: ${JSON.stringify({ ...publicError(error, operation.signal), requestId })}\n\n`);
    } finally {
      turn.release(); operation.release(); response.off('close', disconnected);
      this.logger.log(JSON.stringify({ requestId, route: '/api/chat', durationMs: Math.round(performance.now() - started), aborted: operation.signal.aborted }));
    }
  }

  @Post('agent')
  @HttpCode(200)
  async run(@Body() input: AgentDto, @Req() request: UserRequest, @Res({ passthrough: true }) response: Response) {
    const operation = this.lifetime.open(this.settings.timeoutMs);
    const requestId = randomUUID(); const started = performance.now();
    const disconnected = () => { if (!response.writableEnded) operation.cancel(); };
    response.on('close', disconnected);
    try { return { data: await this.agent.run(request.user.id, input.question, operation.signal), requestId }; }
    catch (error) { if (operation.signal.aborted && operation.signal.reason?.name === 'TimeoutError') throw new AppError(504, 'MODEL_TIMEOUT', 'Agent运行超时'); throw error; }
    finally { operation.release(); response.off('close', disconnected); this.logger.log(JSON.stringify({ requestId, route: '/api/agent', durationMs: Math.round(performance.now() - started) })); }
  }
}

@Controller()
export class PublicController {
  constructor(private readonly provider: ModelProvider) {}
  @Get('health')
  health() { return { status: 'ok', provider: this.provider.model.name }; }
  @Get()
  async page(@Res() response: Response) { response.type('html').send(await readFile(new URL('../../public/index.html', import.meta.url), 'utf8')); }
  @Get('client.js')
  async client(@Res() response: Response) { response.type('text/javascript').send(await readFile(new URL('../../public/client.js', import.meta.url), 'utf8')); }
}
