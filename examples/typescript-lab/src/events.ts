export class EventBus<Events extends { [Key in keyof Events]: unknown }> {
  private handlers: { [Key in keyof Events]?: Set<(payload: Events[Key]) => void> } = {}

  on<Key extends keyof Events>(event: Key, handler: (payload: Events[Key]) => void): () => void {
    let collection = this.handlers[event]
    if (!collection) { collection = new Set(); this.handlers[event] = collection }
    collection.add(handler)
    return () => { collection.delete(handler) }
  }

  emit<Key extends keyof Events>(event: Key, payload: Events[Key]): void {
    for (const handler of [...(this.handlers[event] ?? [])]) handler(payload)
  }
}
