import { Body, Controller, HttpCode, Inject, Injectable, Post, Req, SetMetadata } from '@nestjs/common';
import { IsString, Length, Matches } from 'class-validator';
import type { Request } from 'express';
export const LOGIN = 'LOGIN_SERVICE';
// Same metadata key consumed by the global guards in app.ts.
const Public = () => SetMetadata('public', true);
export class LoginDto {
  @IsString() @Matches(/^[a-zA-Z0-9_-]{1,64}$/) username!: string;
  @IsString() @Length(1, 128) password!: string;
}
type LoginCore = { login(input: LoginDto, client: string | undefined): Promise<unknown> };
@Injectable()
export class AuthService {
  constructor(@Inject(LOGIN) private readonly loginCore: LoginCore) {}
  login(body: LoginDto, client: string | undefined) { return this.loginCore.login(body, client); }
}
@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly service: AuthService) {}
  @Post('login') @HttpCode(200) @Public()
  async login(@Body() body: LoginDto, @Req() request: Request) {
    return { data: await this.service.login(body, request.socket.remoteAddress) };
  }
}
