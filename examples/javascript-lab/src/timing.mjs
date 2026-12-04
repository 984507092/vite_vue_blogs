export function debounce(callback, wait = 100) {
  let timer;
  const wrapped = function (...argumentsList) {
    clearTimeout(timer);
    timer = setTimeout(() => callback.apply(this, argumentsList), wait);
  };
  wrapped.cancel = () => clearTimeout(timer);
  return wrapped;
}

export function throttle(callback, interval = 100) {
  let last = -Infinity;
  return function (...argumentsList) {
    const now = performance.now();
    if (now - last < interval) return;
    last = now;
    return callback.apply(this, argumentsList);
  };
}
