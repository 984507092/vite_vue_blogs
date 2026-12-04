export function createStore<State>(initial: State) {
  let state = structuredClone(initial)
  const listeners = new Set<(state: Readonly<State>) => void>()
  return {
    getState(): Readonly<State> { return structuredClone(state) },
    update(reducer: (previous: Readonly<State>) => State): void {
      state = structuredClone(reducer(structuredClone(state)))
      for (const listener of [...listeners]) listener(structuredClone(state))
    },
    subscribe(listener: (state: Readonly<State>) => void): () => void {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}
