// A deliberately small exact-path router for the node:http lesson.
// No parameters, wildcards, prefixes or implicit trailing-slash handling.
function createRouter() {
  const routes = new Map();
  function register(method, path, handler) {
    if (typeof path !== 'string' || !path.startsWith('/') || /[?#]/.test(path)) throw new TypeError('Use a pathname without a query or fragment');
    if (typeof handler !== 'function') throw new TypeError('Route handler must be a function');
    const key = method + ' ' + path;
    if (routes.has(key)) throw new Error('Route already registered: ' + key);
    routes.set(key, handler);
  }
  return {
    get(path, handler) { register('GET', path, handler); },
    post(path, handler) { register('POST', path, handler); },
    async dispatch(req, res) {
      const pathname = new URL(req.url, 'http://localhost').pathname;
      const handler = routes.get(req.method + ' ' + pathname);
      if (!handler) return false;
      await handler(req, res);
      return true;
    },
  };
}
module.exports = { createRouter };
