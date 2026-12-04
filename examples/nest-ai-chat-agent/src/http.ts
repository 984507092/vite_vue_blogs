import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { Catch, HttpException } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { AppError } from './core.js';
import type { UserRequest } from './contracts.js';

export function publicError(error: unknown, signal?: AbortSignal) {
  if (signal?.aborted && signal.reason?.name === 'TimeoutError') return { code: 'MODEL_TIMEOUT', message: '模型生成超时，请重试' };
  if (error instanceof AppError) return { code: error.code, message: error.message };
  return { code: 'INTERNAL_ERROR', message: '请求失败，请使用requestId排查' };
}

export async function writeEvent(response: Response, type: string, data: unknown, signal: AbortSignal) {
  signal.throwIfAborted();
  if (!response.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`)) await once(response, 'drain', { signal });
}

@Catch()
export class ApiFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const request = host.switchToHttp().getRequest<UserRequest>();
    let status = 500; let message: unknown = '请求失败';
    if (error instanceof HttpException) { status = error.getStatus(); const payload = error.getResponse(); message = typeof payload === 'string' ? payload : (payload as { message?: unknown }).message; }
    else if (error instanceof AppError) { status = error.status; message = error.message; }
    else if (error && typeof error === 'object' && 'type' in error) {
      if (error.type === 'entity.too.large') { status = 413; message = '正文超过16KiB'; }
      if (error.type === 'entity.parse.failed') { status = 400; message = 'JSON无效'; }
    }
    if (!response.headersSent) response.status(status).json({ error: { statusCode: status, message, requestId: request.requestId ?? randomUUID() } });
  }
}
