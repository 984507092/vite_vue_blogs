import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { LAB_CONFIG, LabConfig } from './config';

export type Actor = 'alice' | 'bob';
export type ActorRequest = Request & { actor: Actor };

@Injectable()
export class BearerAuthGuard implements CanActivate {
  constructor(@Inject(LAB_CONFIG) private readonly config: LabConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ActorRequest>();
    const header = request.headers.authorization;
    const token = typeof header === 'string' ? /^Bearer ([^\s]+)$/i.exec(header)?.[1] : undefined;
    if (token === this.config.aliceToken) request.actor = 'alice';
    else if (token === this.config.bobToken) request.actor = 'bob';
    else throw new UnauthorizedException('A configured teaching Bearer token is required.');
    return true;
  }
}
