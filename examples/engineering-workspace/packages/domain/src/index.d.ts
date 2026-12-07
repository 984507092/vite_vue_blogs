export interface Task { id: number; title: string; done: boolean }
export interface TaskStore { add(title: string): Task; toggle(id: number): Task; snapshot(): Task[] }
export function createTaskStore(initial?: readonly Task[]): TaskStore
export function acceptFrameMessage(event: { origin: string; source: unknown; data: unknown }, expectedOrigin: string, expectedSource: unknown): import('@eng/contracts').FrameMessage
export const unusedLargeMarker: string
