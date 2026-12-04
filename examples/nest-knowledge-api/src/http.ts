import { randomUUID } from 'node:crypto';
import { Catch, HttpException, Injectable } from '@nestjs/common';
import type { ArgumentsHost, CallHandler, ExceptionFilter, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { map } from 'rxjs';
import type { Response } from 'express';
import type { AuthenticatedRequest } from './auth.js';

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const response = context.switchToHttp().getResponse<Response>();
    const requestId = request.requestId ?? randomUUID();
    request.requestId = requestId;
    response.setHeader('x-request-id', requestId);
    return next.handle().pipe(map((data: unknown) => ({ data, requestId })));
  }
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const request = host.switchToHttp().getRequest<AuthenticatedRequest>();
    const response = host.switchToHttp().getResponse<Response>();
    let status = 500;
    let message: string | string[] = '服务器内部错误';
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      message = typeof body === 'string' ? body : (body as { message?: string | string[] }).message ?? exception.message;
    } else if (exception && typeof exception === 'object' && 'type' in exception) {
      if (exception.type === 'entity.too.large') { status = 413; message = '请求体超过 32 KiB'; }
      if (exception.type === 'entity.parse.failed') { status = 400; message = 'JSON 格式无效'; }
    }
    const requestId = request.requestId ?? randomUUID();
    response.setHeader('x-request-id', requestId);
    response.status(status).json({ error: { statusCode: status, message, requestId } });
  }
}
