export interface FrameMessage { channel: 'engineering-lab'; version: 1; type: 'ready' | 'set-title' | 'status'; text: string }
export function parseFrameMessage(value: unknown): FrameMessage
