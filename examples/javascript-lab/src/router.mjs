export function matchRoute(hash) {
  const route = hash.replace(/^#/, '') || '/';
  if (route === '/') return { name: 'all', filter: 'all' };
  if (route === '/done') return { name: 'done', filter: 'done' };
  return { name: 'not-found', filter: null };
}

export function createRouter(browser, callback) {
  const handle = () => callback(matchRoute(browser.location.hash));
  browser.addEventListener('hashchange', handle);
  handle();
  return () => browser.removeEventListener('hashchange', handle);
}
