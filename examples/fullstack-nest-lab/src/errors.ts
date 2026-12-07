import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    const detail = exception instanceof HttpException ? exception.getResponse() : undefined;
    const message = status >= 500 ? 'Internal server error' : typeof detail === 'string' ? detail
      : detail && typeof detail === 'object' && 'message' in detail ? detail.message : 'Request failed';
    host.switchToHttp().getResponse<Response>().status(status).json({ error: { status, message } });
  }
}
