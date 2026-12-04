import 'reflect-metadata';
import { Injectable, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ScheduleModule, Interval } from '@nestjs/schedule';
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway, WsException } from '@nestjs/websockets';

interface Client {
  handshake: { auth?: { token?: string } };
  data: { userId?: string };
  disconnect(close: boolean): void;
}

@WebSocketGateway({ transports: ['websocket'] })
export class NotesGateway {
  handleConnection(client: Client) {
    if (client.handshake.auth?.token !== 'local-websocket-lesson') { client.disconnect(true); return; }
    client.data.userId = 'alice';
  }
  @SubscribeMessage('echo')
  echo(@MessageBody() input: unknown, @ConnectedSocket() client: Client) {
    if (!client.data.userId) throw new WsException('unauthorized');
    if (!input || typeof input !== 'object' || !('text' in input) || typeof input.text !== 'string' || input.text.length > 100) throw new WsException('invalid text');
    return { event: 'echo-result', data: { userId: client.data.userId, text: input.text } };
  }
}

@Injectable()
export class TickService {
  count = 0;
  @Interval(40)
  tick() { this.count += 1; }
}

@Module({ imports: [ScheduleModule.forRoot()], providers: [NotesGateway, TickService] })
class AppModule {}

export function createLab() { return NestFactory.create(AppModule, { logger: false }); }
