import type { Request } from 'express';

export interface Message { role: 'user' | 'assistant'; content: string }
export interface OutputItem { type: string; [key: string]: unknown }
export interface ModelContract {
  readonly name: string;
  stream(input: Message[], signal: AbortSignal): AsyncIterable<string>;
  complete(input: unknown[], tools: unknown[], signal: AbortSignal): Promise<OutputItem[]>;
}
export interface Settings {
  host: string;
  port: number;
  timeoutMs: number;
  contextBytes: number;
  maxSteps: number;
  tokens: Record<string, string>;
}
export type UserRequest = Request & { user: { id: string }; requestId?: string };
export const SETTINGS = Symbol('SETTINGS');
export const MODEL = Symbol('MODEL');
