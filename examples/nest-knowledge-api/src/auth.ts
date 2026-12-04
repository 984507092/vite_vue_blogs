import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { Body, ConflictException, Controller, HttpCode, Injectable, Post, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { DatabaseService } from './database.js';
import { CredentialsDto } from './dto.js';

export type AuthenticatedRequest = Request & { user: { id: string }; requestId?: string };

function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => scrypt(password, salt, 64, (error, key) => error ? reject(error) : resolve(key)));
}

@Injectable()
export class AuthService {
  constructor(private readonly database: DatabaseService, private readonly jwt: JwtService) {}

  private token(identifier: string) {
    return { accessToken: this.jwt.sign({ sub: identifier }), tokenType: 'Bearer', expiresIn: 3600 };
  }

  async register(input: CredentialsDto) {
    const salt = randomBytes(16).toString('hex');
    const hash = (await derive(input.password, salt)).toString('hex');
    const identifier = randomUUID();
    const result = this.database.connection.prepare('INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING')
      .run(identifier, input.email, `${salt}:${hash}`, new Date().toISOString());
    if (result.changes === 0) throw new ConflictException('邮箱已注册');
    return this.token(identifier);
  }

  async login(input: CredentialsDto) {
    const user = this.database.connection.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(input.email) as { id: string; password_hash: string } | undefined;
    const [salt, stored] = user?.password_hash.split(':') ?? ['00000000000000000000000000000000', '00'.repeat(64)];
    const actual = await derive(input.password, salt);
    const expected = Buffer.from(stored, 'hex');
    if (!user || expected.length !== actual.length || !timingSafeEqual(actual, expected)) throw new UnauthorizedException('邮箱或密码错误');
    return this.token(user.id);
  }
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const match = /^Bearer ([^\s]+)$/.exec(request.headers.authorization ?? '');
    if (!match) throw new UnauthorizedException('请先登录');
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(match[1], { algorithms: ['HS256'] });
      if (typeof payload.sub !== 'string' || !payload.sub) throw new Error('Invalid subject');
      request.user = { id: payload.sub };
      return true;
    } catch { throw new UnauthorizedException('登录凭证无效或已过期'); }
  }
}

@ApiTags('认证')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body() input: CredentialsDto) { return this.auth.register(input); }

  @Post('login')
  @HttpCode(200)
  login(@Body() input: CredentialsDto) { return this.auth.login(input); }
}
