export class Emitter {
  #events = new Map();

  on(name, callback) {
    if (typeof callback !== 'function') throw new TypeError('监听器必须是函数');
    const listeners = this.#events.get(name) || new Set();
    listeners.add(callback);
    this.#events.set(name, listeners);
    return () => this.off(name, callback);
  }

  off(name, callback) {
    const listeners = this.#events.get(name);
    if (!listeners) return;
    listeners.delete(callback);
    if (!listeners.size) this.#events.delete(name);
  }

  once(name, callback) {
    const wrapped = (...argumentsList) => {
      this.off(name, wrapped);
      callback(...argumentsList);
    };
    return this.on(name, wrapped);
  }

  emit(name, ...argumentsList) {
    const listeners = [...(this.#events.get(name) || [])];
    listeners.forEach(callback => callback(...argumentsList));
    return listeners.length;
  }

  listenerCount(name) { return this.#events.get(name)?.size || 0; }
}
