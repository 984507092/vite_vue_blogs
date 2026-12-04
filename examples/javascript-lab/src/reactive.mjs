const dependencies = new WeakMap();
const proxies = new WeakMap();
let activeEffect;

function cleanup(runner) {
  runner.dependencies.forEach(listeners => listeners.delete(runner));
  runner.dependencies.clear();
}

export function effect(callback) {
  const runner = () => {
    if (!runner.active) return callback();
    if (activeEffect === runner) return;
    cleanup(runner);
    const previous = activeEffect;
    activeEffect = runner;
    try { return callback(); } finally { activeEffect = previous; }
  };
  runner.dependencies = new Set();
  runner.active = true;
  runner.stop = () => { cleanup(runner); runner.active = false; };
  runner();
  return runner;
}

export function reactive(target) {
  if (target === null || typeof target !== 'object') return target;
  if (proxies.has(target)) return proxies.get(target);
  const prototype = Object.getPrototypeOf(target);
  if (!Array.isArray(target) && prototype !== Object.prototype && prototype !== null) return target;
  const proxy = new Proxy(target, {
    get(object, key, receiver) {
      const value = Reflect.get(object, key, receiver);
      if (activeEffect) {
        const byKey = dependencies.get(object) || new Map();
        const listeners = byKey.get(key) || new Set();
        listeners.add(activeEffect);
        activeEffect.dependencies.add(listeners);
        byKey.set(key, listeners);
        dependencies.set(object, byKey);
      }
      return reactive(value);
    },
    set(object, key, value, receiver) {
      const previous = Reflect.get(object, key, receiver);
      const success = Reflect.set(object, key, value, receiver);
      if (success && !Object.is(previous, value)) {
        [...(dependencies.get(object)?.get(key) || [])].forEach(runner => {
          if (runner !== activeEffect) runner();
        });
      }
      return success;
    },
  });
  proxies.set(target, proxy);
  proxies.set(proxy, proxy);
  return proxy;
}
